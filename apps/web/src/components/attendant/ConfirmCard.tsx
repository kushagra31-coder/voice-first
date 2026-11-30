"use client";

import { useState } from "react";
import { BLOOD_GROUPS, COMPONENTS, type BloodGroup, type Component } from "@app/shared";
import type { RequestFields } from "@/features/types";

const UNITS = [1, 2, 3, 4, 5, 6] as const;

export function bloodGroupLabel(g: BloodGroup): string {
  return g.replace("+", " positive").replace("-", " negative");
}

export function componentLabel(c: Component): string {
  return c.replace("_", " ");
}

type ConfirmCardProps = {
  fields: Partial<RequestFields>;
  onSet: (fields: Partial<RequestFields>) => void;
};

/** "Alert donors for [2] units of [O negative] [whole blood], slip [4821]": every highlighted word is editable. */
export function ConfirmCard({ fields, onSet }: ConfirmCardProps) {
  const [slip, setSlip] = useState(fields.slipId ?? "");
  const [seenSlip, setSeenSlip] = useState(fields.slipId);
  if (fields.slipId !== seenSlip) {
    // changed by voice: show it
    setSeenSlip(fields.slipId);
    setSlip(fields.slipId ?? "");
  }

  const commitSlip = () => {
    if (/^\d{4,6}$/.test(slip)) {
      if (slip !== fields.slipId) onSet({ slipId: slip });
    } else {
      setSlip(fields.slipId ?? ""); // not a valid slip number: put the old one back
    }
  };

  return (
    <div className="mid-body mid--c">
      <p className="kick">Is this correct?</p>
      <p className="sent">
        Alert donors for{" "}
        <select
          aria-label="Units"
          value={fields.units ?? ""}
          onChange={(e) => onSet({ units: Number(e.target.value) })}
        >
          {UNITS.map((u) => (
            <option key={u} value={u}>
              {u}
            </option>
          ))}
        </select>{" "}
        {fields.units === 1 ? "unit" : "units"} of{" "}
        <select
          aria-label="Blood group"
          value={fields.bloodGroup ?? ""}
          onChange={(e) => onSet({ bloodGroup: e.target.value as BloodGroup })}
        >
          {BLOOD_GROUPS.map((g) => (
            <option key={g} value={g}>
              {bloodGroupLabel(g)}
            </option>
          ))}
        </select>{" "}
        <select
          aria-label="Component"
          value={fields.component ?? ""}
          onChange={(e) => onSet({ component: e.target.value as Component })}
        >
          {COMPONENTS.map((c) => (
            <option key={c} value={c}>
              {componentLabel(c)}
            </option>
          ))}
        </select>
        , slip{" "}
        <input
          aria-label="Slip number"
          value={slip}
          inputMode="numeric"
          size={Math.max(4, slip.length)}
          maxLength={6}
          onChange={(e) => setSlip(e.target.value.replace(/\D/g, ""))}
          onBlur={commitSlip}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
          }}
        />
      </p>
      <p className="hint">Tap any highlighted word to change it</p>
    </div>
  );
}

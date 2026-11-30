"use client";

import { useRef, type KeyboardEvent } from "react";
import { BLOOD_GROUPS, COMPONENTS, type BloodGroup, type Component } from "@app/shared";
import type { RequestFields } from "@/features/types";
import { LazyOptionWheel } from "@/components/ui/LazyOptionWheel";
import {
  FIELD_NAMES,
  UNIT_OPTIONS,
  bloodGroupLabel,
  componentTitle,
  slipDraftDigits,
  unitsPhrase,
  type EditField,
} from "@/features/attendant/confirmView";
import { formatBloodGroupSymbol } from "@/features/attendant/viewModel";

type FieldPickerProps = {
  field: EditField;
  /** the draft; only the key for `field` is read */
  draft: Partial<RequestFields>;
  onDraft: (patch: Partial<RequestFields>) => void;
};

/**
 * Back layer of the Confirming card: one picker for the field that was tapped.
 * Holds no state of its own; the shell owns the draft and decides Done or Cancel.
 * The shell keys this component per opening, so the units wheel starts at the current value.
 */
export function FieldPicker({ field, draft, onDraft }: FieldPickerProps) {
  return (
    <div className="mid-body cf-picker">
      <div className="mid__h">
        <h2>{FIELD_NAMES[field]}</h2>
      </div>
      {field === "bloodGroup" ? (
        <TileGroup<BloodGroup>
          label="Blood group"
          columns={4}
          options={BLOOD_GROUPS.map((g) => ({
            value: g,
            glyph: formatBloodGroupSymbol(g),
            spoken: bloodGroupLabel(g),
          }))}
          value={draft.bloodGroup}
          onChange={(bloodGroup) => onDraft({ bloodGroup })}
        />
      ) : null}
      {field === "component" ? (
        <TileGroup<Component>
          label="Component"
          columns={1}
          options={COMPONENTS.map((c) => ({ value: c, glyph: componentTitle(c), spoken: componentTitle(c) }))}
          value={draft.component}
          onChange={(component) => onDraft({ component })}
        />
      ) : null}
      {field === "units" ? (
        <UnitsWheel value={draft.units} onChange={(units) => onDraft({ units })} />
      ) : null}
      {field === "slipId" ? (
        <SlipCells value={draft.slipId ?? ""} onChange={(slipId) => onDraft({ slipId })} />
      ) : null}
    </div>
  );
}

type TileOption<T extends string> = {
  value: T;
  /** what the tile shows */
  glyph: string;
  /** what a screen reader says */
  spoken: string;
};

/** Large tiles in a radiogroup. Arrow keys move the selection; the focused tile is the tab stop. */
function TileGroup<T extends string>({
  label,
  columns,
  options,
  value,
  onChange,
}: {
  label: string;
  columns: number;
  options: TileOption<T>[];
  value: T | undefined;
  onChange: (value: T) => void;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const selected = options.findIndex((o) => o.value === value);
  // with nothing chosen yet, the first tile is the tab stop
  const stop = selected >= 0 ? selected : 0;

  const move = (from: number, delta: number) => {
    const next = Math.min(options.length - 1, Math.max(0, from + delta));
    const option = options[next];
    if (!option) return;
    onChange(option.value);
    refs.current[next]?.focus();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const delta: Record<string, number> = {
      ArrowRight: 1,
      ArrowDown: columns,
      ArrowLeft: -1,
      ArrowUp: -columns,
    };
    const step = delta[e.key];
    if (step === undefined) return;
    e.preventDefault();
    move(index, step);
  };

  return (
    <div
      className={`cf-tiles cf-tiles--${columns}`}
      role="radiogroup"
      aria-label={label}
    >
      {options.map((option, i) => {
        const on = option.value === value;
        return (
          <button
            key={option.value}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={option.spoken}
            tabIndex={i === stop ? 0 : -1}
            className={`cf-tile${on ? " is-on" : ""}`}
            onClick={() => onChange(option.value)}
            onKeyDown={(e) => onKeyDown(e, i)}
          >
            {option.glyph}
          </button>
        );
      })}
    </div>
  );
}

/** Units 1 to 6 on the same centred wheel the language picker uses. */
function UnitsWheel({ value, onChange }: { value: number | undefined; onChange: (units: number) => void }) {
  const start = Math.max(0, UNIT_OPTIONS.indexOf(value ?? 1));
  return (
    <div className="cf-wheel">
      <LazyOptionWheel
        items={UNIT_OPTIONS.map(unitsPhrase)}
        defaultSelected={start}
        onChange={(i) => {
          const units = UNIT_OPTIONS[i];
          if (units !== undefined) onChange(units);
        }}
        side="center"
        fontSize={2.6}
        spacing={1.45}
        tilt={0}
        blur={1.5}
        fade={0.32}
        minOpacity={0.12}
        textColor="#8a8a8a"
        activeColor="#ffffff"
        ariaLabel="Units"
      />
    </div>
  );
}

const SLIP_CELLS = 6;

/**
 * Slip number: one real input (numeric keyboard, paste) drawn as six cells.
 * The first four are required; the last two are for 5 or 6 digit slips.
 */
function SlipCells({ value, onChange }: { value: string; onChange: (slip: string) => void }) {
  const cells = Array.from({ length: SLIP_CELLS }, (_, i) => value[i] ?? "");
  const nextIndex = value.length < SLIP_CELLS ? value.length : -1;

  return (
    <div className="cf-slip-wrap">
      <div className="cf-slip">
        <div className="cf-slip__cells" aria-hidden="true">
          {cells.map((digit, i) => (
            <span
              key={`${i}:${digit}`}
              className={`cf-slip__cell${i >= 4 ? " is-opt" : ""}${digit ? " is-filled" : ""}${i === nextIndex && !digit ? " is-next" : ""}`}
            >
              {digit}
            </span>
          ))}
        </div>
        <input
          className="cf-slip__input"
          type="text"
          inputMode="numeric"
          autoComplete="off"
          pattern="[0-9]*"
          maxLength={SLIP_CELLS}
          value={value}
          aria-label="Slip number"
          aria-describedby="cf-slip-hint"
          autoFocus
          onChange={(e) => onChange(slipDraftDigits(e.target.value))}
        />
      </div>
      <p id="cf-slip-hint" className="cf-slip__hint">
        4 to 6 digits
      </p>
    </div>
  );
}

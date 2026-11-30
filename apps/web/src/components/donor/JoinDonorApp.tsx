"use client";

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import Link from "next/link";
import { BLOOD_GROUPS, type BloodGroup, type Language, type LastDonated } from "@app/shared";
import { CardSwap } from "@/components/attendant/CardSwap";
import { BackIcon, CheckIcon } from "@/components/ui/icons";
import { Reveal } from "@/components/ui/Reveal";
import { ApiClientError } from "@/lib/api";
import { getApi } from "@/lib/get-api";
import {
  buildJoinBody,
  MOCK_FALLBACK_LOCATION,
  type JoinFormInput,
  type JoinLocation,
} from "@/features/donor/join";

type ChipOption<T extends string> = { value: T; label: string; lang?: string };

const BLOOD_OPTIONS: ChipOption<BloodGroup>[] = BLOOD_GROUPS.map((g) => ({ value: g, label: g }));

const LAST_DONATED_OPTIONS: ChipOption<LastDonated>[] = [
  { value: "never", label: "Never" },
  { value: "lt3m", label: "Under 3 months" },
  { value: "3to6m", label: "3 to 6 months" },
  { value: "gt6m", label: "Over 6 months" },
];

const LANGUAGE_OPTIONS: ChipOption<Language>[] = [
  { value: "hi", label: "हिन्दी", lang: "hi" },
  { value: "mr", label: "मराठी", lang: "mr" },
  { value: "gu", label: "ગુજરાતી", lang: "gu" },
  { value: "en", label: "English", lang: "en" },
];

const NO_GEOLOCATION = "Location is not available on this device.";
const LOCATION_DENIED = "Location access is blocked. Allow it in your browser settings, then try again.";
const LOCATION_FAILED = "Could not get your location. Try again.";

type LocationStatus = "idle" | "finding" | "saved" | "error";

type DoneState = { firstName: string; bloodGroup: BloodGroup };

/** Demo convenience: the page is only given a fake location when the URL asks for mock mode. */
function isMockMode(): boolean {
  return new URLSearchParams(window.location.search).get("mock") === "1";
}

function joinErrorMessage(err: unknown): string {
  if (err instanceof ApiClientError) {
    if (err.code === "DUPLICATE_DONOR") return "This number is already registered. Thank you!";
    if (err.code === "VALIDATION_ERROR") return err.message;
  }
  return "Could not reach the server. Try again.";
}

type ChipGroupProps<T extends string> = {
  labelId: string;
  options: readonly ChipOption<T>[];
  value: T | null;
  onChange: (value: T) => void;
  columns: 2 | 4;
};

/** Accessible radio group rendered as chips. Roving tabindex; arrow keys move and select. */
function ChipGroup<T extends string>({ labelId, options, value, onChange, columns }: ChipGroupProps<T>) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  // the checked chip, or the first one, is the single tab stop
  const rovingIndex = Math.max(0, options.findIndex((o) => o.value === value));

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const delta = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (delta === 0) return;
    e.preventDefault();
    const next = (index + delta + options.length) % options.length;
    const option = options[next];
    if (!option) return;
    onChange(option.value);
    refs.current[next]?.focus();
  };

  return (
    <div role="radiogroup" aria-labelledby={labelId} className={`dj-chips dj-chips--${columns}`}>
      {options.map((option, index) => (
        <button
          key={option.value}
          ref={(el) => {
            refs.current[index] = el;
          }}
          type="button"
          role="radio"
          aria-checked={option.value === value}
          tabIndex={index === rovingIndex ? 0 : -1}
          className="dj-chip"
          lang={option.lang}
          onClick={() => onChange(option.value)}
          onKeyDown={(e) => onKeyDown(e, index)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function JoinDonorApp() {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [bloodGroup, setBloodGroup] = useState<BloodGroup | null>(null);
  const [lastDonated, setLastDonated] = useState<LastDonated | null>(null);
  const [language, setLanguage] = useState<Language>("hi");
  const [location, setLocation] = useState<JoinLocation | null>(null);
  const [locStatus, setLocStatus] = useState<LocationStatus>("idle");
  const [locMessage, setLocMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [done, setDone] = useState<DoneState | null>(null);
  const successHeadingRef = useRef<HTMLHeadingElement>(null);

  const form: JoinFormInput = { name, phone, bloodGroup, lastDonated, language, location };
  const check = buildJoinBody(form);
  const hint = check.ok ? "Ready. Tap Join as donor." : check.error;

  // move focus to the confirmation once it has blurred in
  useEffect(() => {
    if (done) successHeadingRef.current?.focus();
  }, [done]);

  function requestLocation() {
    const fail = (message: string) => {
      if (isMockMode()) {
        setLocation(MOCK_FALLBACK_LOCATION);
        setLocStatus("saved");
        setLocMessage(null);
        return;
      }
      setLocation(null);
      setLocStatus("error");
      setLocMessage(message);
    };

    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      fail(NO_GEOLOCATION);
      return;
    }
    setLocStatus("finding");
    setLocMessage(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocStatus("saved");
      },
      (err) => fail(err.code === err.PERMISSION_DENIED ? LOCATION_DENIED : LOCATION_FAILED),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
    );
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitting) return;
    const result = buildJoinBody(form);
    if (!result.ok) {
      setSubmitError(result.error);
      return;
    }
    setSubmitting(true);
    setSubmitError(null);
    try {
      await getApi().joinDonor(result.body);
      setDone({
        firstName: result.body.name.split(" ")[0] ?? result.body.name,
        bloodGroup: result.body.bloodGroup,
      });
    } catch (err: unknown) {
      setSubmitError(joinErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  const locLabel =
    locStatus === "finding"
      ? "Finding you…"
      : locStatus === "saved"
        ? "Location saved"
        : locStatus === "error"
          ? "Try location again"
          : "Use my current location";

  const submitLabel = submitting ? "Joining…" : "Join as donor";

  const formLayer = (
    <div className="dj-scroll">
      <form id="dj-form" className="dj-form" onSubmit={handleSubmit} noValidate>
        <div className="dj-field">
          <label htmlFor="dj-name" className="dj-label">
            Your name
          </label>
          <input
            id="dj-name"
            className="dj-input"
            name="name"
            type="text"
            autoComplete="name"
            maxLength={60}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>

        <div className="dj-field">
          <label htmlFor="dj-phone" className="dj-label">
            Mobile number
          </label>
          <div className="dj-phone">
            <span className="dj-prefix" aria-hidden="true">
              +91
            </span>
            <input
              id="dj-phone"
              className="dj-input"
              name="phone"
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(-10))}
            />
          </div>
        </div>

        <div className="dj-field">
          <span id="dj-bg-label" className="dj-label">
            Blood group
          </span>
          <ChipGroup
            labelId="dj-bg-label"
            columns={4}
            options={BLOOD_OPTIONS}
            value={bloodGroup}
            onChange={(v) => setBloodGroup(v)}
          />
        </div>

        <div className="dj-field">
          <span id="dj-last-label" className="dj-label">
            Last donated
          </span>
          <ChipGroup
            labelId="dj-last-label"
            columns={2}
            options={LAST_DONATED_OPTIONS}
            value={lastDonated}
            onChange={(v) => setLastDonated(v)}
          />
          <p className="dj-hint">You are alerted only 90 days after your last donation.</p>
        </div>

        <div className="dj-field">
          <span id="dj-lang-label" className="dj-label">
            Language
          </span>
          <ChipGroup
            labelId="dj-lang-label"
            columns={2}
            options={LANGUAGE_OPTIONS}
            value={language}
            onChange={(v) => setLanguage(v)}
          />
        </div>

        <div className="dj-field">
          <span className="dj-label">Location</span>
          <button
            type="button"
            className="dj-loc"
            data-state={locStatus}
            disabled={locStatus === "finding"}
            onClick={requestLocation}
            aria-describedby="dj-loc-hint"
          >
            {locStatus === "saved" ? <CheckIcon /> : null}
            {locLabel}
          </button>
          <p id="dj-loc-hint" className="dj-hint">
            We alert you only for requests within 5 km.
          </p>
          {locMessage ? (
            <p role="status" className="dj-hint dj-hint--warn">
              {locMessage}
            </p>
          ) : null}
        </div>
      </form>
    </div>
  );

  const successLayer = done ? (
    <div className="dj-scroll dj-success">
      <h2 ref={successHeadingRef} tabIndex={-1} className="dj-success__h">
        You&apos;re in, {done.firstName}.
      </h2>
      <p>
        When a patient near you needs {done.bloodGroup}, you get a WhatsApp message. Tap Haan to help.
      </p>
    </div>
  ) : null;

  return (
    <main className="stage">
      <section className="phone phone--enter" aria-label="Become a donor">
        <div className="top dj-top">
          <div className="bar">
            <Link href="/" className="round bare dj-back" aria-label="Back to home">
              <BackIcon />
            </Link>
            <span className="brand">Haan</span>
            <span aria-hidden="true" />
          </div>
          <div className="top__body">
            <p className="t-kick">Become a donor</p>
            <div role="heading" aria-level={1} className="dj-title">
              <Reveal text="Save a life near you." delay={50} />
            </div>
          </div>
        </div>

        <CardSwap showBack={done !== null} front={formLayer} back={successLayer} />

        <div className="dj-foot">
          {submitError ? (
            <p role="alert" className="dj-error">
              {submitError}
            </p>
          ) : null}
          {done ? null : (
            <p id="dj-hint" className="dj-hint">
              {hint}
            </p>
          )}
        </div>

        <div className={done ? "dock dj-dock dj-dock--done" : "dock dj-dock"}>
          {done ? (
            <Link href="/" className="pill pill--dark dj-done">
              Done
            </Link>
          ) : (
            <button
              type="submit"
              form="dj-form"
              className="pill dj-submit"
              disabled={!check.ok || submitting}
              aria-busy={submitting || undefined}
              aria-label={submitLabel}
              aria-describedby="dj-hint"
            >
              <Reveal text={submitLabel} delay={60} />
            </button>
          )}
        </div>
      </section>
    </main>
  );
}

"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import type { HospitalDTO, Language } from "@app/shared";
import { useAttendant } from "@/features/attendant/useAttendant";
import { getApi } from "@/lib/get-api";
import { Dock } from "./Dock";
import { IdleCard } from "./IdleCard";
import { Mark } from "./Mark";
import { Pill } from "./Pill";
import { TopBar } from "./TopBar";
import { TranscriptCard } from "./TranscriptCard";

type AttendantViewMode = "home" | "idle" | "listening" | "other";

type AttendantShellProps = {
  mode: AttendantViewMode;
  hospital: HospitalDTO | null;
  interim: string;
  level: number;
  isListening: boolean;
  lastSpoken: string;
  language: Language;
  onFindBlood: () => void;
  onBackHome: () => void;
  onTapMic: () => void;
  onStop: () => void;
};

function noop() {
  // TODO: implement secondary controls (settings, back, change location, keyboard)
}

function subscribeNoop() {
  return () => {};
}

function AttendantShell({
  mode,
  hospital,
  interim,
  level,
  isListening,
  lastSpoken,
  language,
  onFindBlood,
  onBackHome,
  onTapMic,
  onStop,
}: AttendantShellProps) {
  const isHomeOrIdle = mode === "home" || mode === "idle";
  const isHome = mode === "home";
  const isIdle = mode === "idle";

  const phoneClassName = isHomeOrIdle
    ? isIdle
      ? "phone phone--home-idle is-idle"
      : "phone phone--home-idle"
    : "phone";

  const ariaLabel =
    mode === "home"
      ? "Haan"
      : mode === "idle"
        ? "Idle"
        : mode === "listening"
          ? "Listening"
          : "Haan";

  const lastSpokenHasDevanagari = /[\u0900-\u097F]/.test(lastSpoken);

  return (
    <main className="stage">
      <section className={phoneClassName} aria-label={ariaLabel}>
        {isHomeOrIdle ? (
          <>
            <div className="top">
              <TopBar
                leftKind="settings"
                brandHidden
                inert={isHome}
                onLeftClick={noop}
              />
            </div>

            <IdleCard
              city={hospital?.city}
              hospitalName={hospital?.name}
              inert={isHome}
              onChangeLocation={noop}
            />

            <Dock
              mode="idle"
              inert={isHome}
              onPrimaryClick={onTapMic}
              onKeyboardClick={noop}
            />

            <div className="hpaper" aria-hidden="true" />
            <Mark variant="static" className="hmark" ariaLabel="Haan mark" />
            <button
              className="hbrand"
              type="button"
              tabIndex={isIdle ? 0 : -1}
              aria-label={isIdle ? "Haan, back to home" : "Haan"}
              onClick={isIdle ? onBackHome : undefined}
            >
              Haan
            </button>
            <div
              className="hcta"
              inert={isIdle}
              aria-hidden={isIdle || undefined}
            >
              <Pill onClick={onFindBlood}>Find blood</Pill>
            </div>
            <p
              className="htag"
              inert={isIdle}
              aria-hidden={isIdle || undefined}
            >
              One word saves a life.
            </p>
          </>
        ) : mode === "listening" ? (
          <>
            <div className="top top--orb">
              <TopBar leftKind="back" onLeftClick={noop} />
              <Mark variant="orb" level={level} active={isListening} />
            </div>
            <TranscriptCard interim={interim} language={language} />
            <Dock mode="listening" onPrimaryClick={onStop} onKeyboardClick={noop} />
          </>
        ) : (
          // TODO(A07a-2): plug in clarifying, confirming, dispatching, and closed screens
          <>
            <div className="top top--orb">
              <TopBar leftKind="back" onLeftClick={noop} />
              <Mark variant="orb" level={0} active={false} />
            </div>
            <div className="mid mid--c">
              <p
                className="tx"
                lang={lastSpokenHasDevanagari || language === "hi" ? "hi" : undefined}
              >
                {lastSpoken}
              </p>
            </div>
            <Dock mode="listening" onPrimaryClick={onStop} onKeyboardClick={noop} />
          </>
        )}
      </section>
    </main>
  );
}

function AttendantSession() {
  const api = useMemo(() => getApi(), []);
  const hospitalSlug = useMemo(
    () => new URLSearchParams(window.location.search).get("h"),
    [],
  );
  const { snapshot, tapMic, stop, interim, level, isListening, lastSpoken } = useAttendant({
    api,
    hospitalSlug,
    voice: true,
  });

  const [showHome, setShowHome] = useState(true);

  useEffect(() => {
    if (window.location.hash === "#idle") {
      const id = window.requestAnimationFrame(() => setShowHome(false));
      return () => window.cancelAnimationFrame(id);
    }
  }, []);

  let mode: AttendantViewMode;
  if (snapshot.matches("idle")) {
    mode = showHome ? "home" : "idle";
  } else if (snapshot.matches("listening")) {
    mode = "listening";
  } else {
    // TODO(A07a-2): route clarifying, confirming, dispatching, closed states here
    mode = "other";
  }

  return (
    <AttendantShell
      mode={mode}
      hospital={snapshot.context.hospital}
      interim={interim}
      level={level}
      isListening={isListening}
      lastSpoken={lastSpoken}
      language={snapshot.context.language}
      onFindBlood={() => setShowHome(false)}
      onBackHome={() => setShowHome(true)}
      onTapMic={tapMic}
      onStop={stop}
    />
  );
}

export function AttendantApp() {
  const ready = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false,
  );

  if (!ready) {
    return (
      <AttendantShell
        mode="home"
        hospital={null}
        interim=""
        level={0}
        isListening={false}
        lastSpoken=""
        language="hi"
        onFindBlood={noop}
        onBackHome={noop}
        onTapMic={noop}
        onStop={noop}
      />
    );
  }

  return <AttendantSession />;
}

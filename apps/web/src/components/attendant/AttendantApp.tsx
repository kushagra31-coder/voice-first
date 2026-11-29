"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import type { HospitalDTO, Language } from "@app/shared";
import { useAttendant } from "@/features/attendant/useAttendant";
import { getApi } from "@/lib/get-api";
import { Dock } from "./Dock";
import { IdleCard } from "./IdleCard";
import { Reveal } from "@/components/ui/Reveal";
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
  /** true until the loader has handed over to the static home mark */
  booting: boolean;
  onLoaderCycle?: () => void;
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
  booting,
  onLoaderCycle,
  onFindBlood,
  onBackHome,
  onTapMic,
  onStop,
}: AttendantShellProps) {
  const isHomeOrIdle = mode === "home" || mode === "idle";
  const isHome = mode === "home";
  const isIdle = mode === "idle";

  const phoneClassName = isHomeOrIdle
    ? `phone phone--home-idle${isIdle ? " is-idle" : ""}${booting ? " phone--booting" : ""}`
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
            <Mark
              variant={booting ? "loader" : "static"}
              className="hmark"
              ariaLabel={booting ? "Loading Haan" : "Haan mark"}
              onCycle={onLoaderCycle}
            />
            <button
              className="hbrand"
              type="button"
              tabIndex={isIdle ? 0 : -1}
              inert={booting}
              aria-label={isIdle ? "Haan, back to home" : "Haan"}
              onClick={isIdle ? onBackHome : undefined}
            >
              Haan
            </button>
            <div
              className="hcta"
              inert={isIdle || booting}
              aria-hidden={isIdle || booting || undefined}
            >
              <Pill onClick={onFindBlood}>Find blood</Pill>
            </div>
            <p
              className="htag"
              inert={isIdle || booting}
              aria-hidden={isIdle || booting || undefined}
            >
              {!isIdle && !booting ? <Reveal text="One word saves a life." delay={90} /> : null}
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
              <div
                className="tx"
                lang={lastSpokenHasDevanagari || language === "hi" ? "hi" : undefined}
              >
                {lastSpoken ? <Reveal text={lastSpoken} delay={50} /> : null}
              </div>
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
  const skipBoot = useMemo(() => window.location.hash === "#idle", []);

  // Boot: the loader mark runs until (min 1.4 s) + fonts loaded + hospital resolved (or 3.5 s cap),
  // then stops at the end of its current turn and simply becomes the home mark.
  const [minElapsed, setMinElapsed] = useState(skipBoot);
  const [capElapsed, setCapElapsed] = useState(skipBoot);
  const [fontsReady, setFontsReady] = useState(skipBoot);
  const [settled, setSettled] = useState(skipBoot);
  const reducedMotion = useMemo(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    [],
  );

  useEffect(() => {
    if (skipBoot) return;
    const t1 = window.setTimeout(() => setMinElapsed(true), 1400);
    const t2 = window.setTimeout(() => setCapElapsed(true), 3500);
    void document.fonts.ready.then(() => setFontsReady(true));
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [skipBoot]);

  const bootReady = minElapsed && fontsReady && (snapshot.context.hospital !== null || capElapsed);

  useEffect(() => {
    if (bootReady && reducedMotion) setSettled(true); // no animation events without motion
  }, [bootReady, reducedMotion]);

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
      booting={!settled}
      onLoaderCycle={() => {
        if (bootReady) setSettled(true);
      }}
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
        booting
        onFindBlood={noop}
        onBackHome={noop}
        onTapMic={noop}
        onStop={noop}
      />
    );
  }

  return <AttendantSession />;
}

"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import type { HospitalDTO, Language } from "@app/shared";
import type { RequestFields } from "@/features/types";
import { useAttendant } from "@/features/attendant/useAttendant";
import { getApi } from "@/lib/get-api";
import { CardSwap } from "./CardSwap";
import { ConfirmCard } from "./ConfirmCard";
import { Dock } from "./Dock";
import { LangCard } from "./LangCard";
import { IdleCard } from "./IdleCard";
import { Reveal } from "@/components/ui/Reveal";
import { Mark } from "./Mark";
import { Pill } from "./Pill";
import { TopBar } from "./TopBar";
import { TranscriptCard } from "./TranscriptCard";

type AttendantViewMode = "home" | "idle" | "listening" | "confirming" | "other";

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
  onSubmitText?: (text: string) => void;
  /** Stop the mic but stay on the Listening screen (keyboard mode). */
  onPauseMic?: () => void;
  onLanguageChange?: (l: Language) => void;
  fields?: Partial<RequestFields>;
  onSetFields?: (f: Partial<RequestFields>) => void;
  onYes?: () => void;
  onNo?: () => void;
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
  onSubmitText,
  onPauseMic,
  onLanguageChange,
  fields = {},
  onSetFields,
  onYes,
  onNo,
}: AttendantShellProps) {
  const [typing, setTyping] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const [pendingLang, setPendingLang] = useState<Language>(language);
  // the screen we came from, so Idle can blur back in after Listening (not on first load or Home → Idle)
  const [prevMode, setPrevMode] = useState(mode);
  const [cameFromOther, setCameFromOther] = useState(false);
  if (prevMode !== mode) {
    setPrevMode(mode);
    setCameFromOther(prevMode === "listening" || prevMode === "other");
    if (mode !== "listening") setTyping(false);
    if (langOpen) setLangOpen(false);
  }

  const isHomeOrIdle = mode === "home" || mode === "idle";
  const isHome = mode === "home";
  const isIdle = mode === "idle";

  const phoneClassName = isHomeOrIdle
    ? `phone phone--home-idle${isIdle ? " is-idle" : ""}${booting ? " phone--booting" : ""}${cameFromOther ? " phone--blur-in" : ""}`
    : "phone phone--enter";

  const ariaLabel =
    mode === "home"
      ? "Haan"
      : mode === "idle"
        ? "Idle"
        : mode === "listening"
          ? "Listening"
          : "Haan";

  const openLang = () => {
    setPendingLang(language);
    setTyping(false);
    setLangOpen(true);
    if (mode === "listening") onPauseMic?.(); // no mic while choosing
  };
  const closeLang = () => {
    setLangOpen(false);
    if (pendingLang !== language) onLanguageChange?.(pendingLang); // re-asks in the new language
    else if (mode === "listening") onTapMic(); // nothing changed: listen again
  };
  const onLanguageClick = () => (langOpen ? closeLang() : openLang());

  const isConfirming = mode === "confirming";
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

            <CardSwap
              inert={isHome}
              showBack={langOpen}
              front={
                <IdleCard
                  city={hospital?.city}
                  hospitalName={hospital?.name}
                  inert={isHome}
                  onChangeLocation={noop}
                />
              }
              back={<LangCard language={language} onPick={setPendingLang} />}
            />

            <Dock
              mode="idle"
              inert={isHome}
              language={language}
              langOpen={langOpen}
              onLanguageClick={onLanguageClick}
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
            {/* one persistent pill: the label blur-changes between "Find blood" (home) and "Tap to speak" (idle) */}
            <div className="hcta" inert={booting} aria-hidden={booting || undefined}>
              <Pill
                onClick={langOpen && isIdle ? closeLang : isIdle ? onTapMic : onFindBlood}
                ariaLabel={langOpen && isIdle ? "Done" : isIdle ? "Tap to speak" : "Find blood"}
              >
                <Reveal text={langOpen && isIdle ? "Done" : isIdle ? "Tap to speak" : "Find blood"} delay={60} />
              </Pill>
            </div>
            <div
              className="htag"
              inert={isIdle || booting}
              aria-hidden={isIdle || booting || undefined}
            >
              {!isIdle && !booting ? <Reveal text="One word saves a life." delay={90} /> : null}
            </div>
          </>
        ) : (
          // listening and the not-yet-built screens share one tree, so the orb, bar and dock never remount
          <>
            <div className={`top ${isConfirming ? "top--confirm" : "top--orb"}`}>
              <TopBar leftKind="back" onLeftClick={onStop} />
              {isConfirming ? (
                <div className="top__body">
                  <p className="t-kick">{hospital?.city ?? ""}</p>
                  <h1 className="t-title">{hospital?.name ?? ""}</h1>
                </div>
              ) : (
                <Mark variant="orb" level={level} active={isListening} />
              )}
            </div>
            <CardSwap
              showBack={langOpen}
              front={
                isConfirming ? (
                  <ConfirmCard fields={fields} onSet={(f) => onSetFields?.(f)} />
                ) : mode === "listening" ? (
                  <TranscriptCard
                    interim={interim}
                    language={language}
                    typing={typing}
                    onSubmitText={(t) => {
                      setTyping(false);
                      onSubmitText?.(t);
                    }}
                  />
                ) : (
                  // TODO(A07a-2): plug in clarifying, confirming, dispatching, and closed screens
                  <div className="mid-body mid--c">
                    <div
                      className="tx"
                      lang={lastSpokenHasDevanagari || language === "hi" ? "hi" : undefined}
                    >
                      {lastSpoken ? <Reveal text={lastSpoken} delay={50} /> : null}
                    </div>
                  </div>
                )
              }
              back={<LangCard language={language} onPick={setPendingLang} />}
            />
            <Dock
              mode={isConfirming ? "confirming" : "listening"}
              onYes={onYes}
              onNo={onNo}
              level={level}
              active={isListening}
              language={language}
              langOpen={langOpen}
              onLanguageClick={onLanguageClick}
              onPrimaryClick={langOpen ? closeLang : onStop}
              onKeyboardClick={() => {
                if (!typing) onPauseMic?.(); // no mic while typing
                setTyping((v) => !v);
              }}
            />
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
  const { snapshot, send, tapMic, stop, stopListening, submitText, interim, level, isListening, lastSpoken } = useAttendant({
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
  } else if (snapshot.matches("confirming")) {
    mode = "confirming";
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
      onSubmitText={submitText}
      onPauseMic={stopListening}
      fields={snapshot.context.fields}
      onSetFields={(fields) => send({ type: "SET_FIELDS", fields })}
      onYes={() => send({ type: "TAP_YES" })}
      onNo={() => send({ type: "TAP_NO" })}
      onLanguageChange={(language) => send({ type: "SET_LANGUAGE", language })}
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

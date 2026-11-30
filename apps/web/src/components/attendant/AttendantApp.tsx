"use client";

import { useEffect, useMemo, useReducer, useRef, useState, useSyncExternalStore } from "react";
import type { BloodGroup, HospitalDTO, Language, RequestDTO } from "@app/shared";
import type { PhoneStep, PromptKey, RequestFields, RequiredField } from "@/features/types";
import { useAttendant } from "@/features/attendant/useAttendant";
import {
  DEMO_OTP,
  INITIAL_UNLOCK_STATE,
  canSubmitPhone as canSubmitPhoneDigits,
  detailsUnlockReducer,
  isUnlocked,
  isValidOtp,
} from "@/features/attendant/detailsUnlock";
import { useOtpAutofill } from "@/features/attendant/useOtpAutofill";
import {
  commitPatch,
  editStartDraft,
  type EditField,
} from "@/features/attendant/confirmView";
import { getApi } from "@/lib/get-api";
import { CardSwap } from "./CardSwap";
import { ClarifyingCard } from "./ClarifyingCard";
import { ClosedCard } from "./ClosedCard";
import { ClosedTop } from "./ClosedTop";
import { ConfirmCard } from "./ConfirmCard";
import { ConfirmTop } from "./ConfirmTop";
import { FieldPicker } from "./FieldPicker";
import { DispatchCard } from "./DispatchCard";
import { DispatchTop } from "./DispatchTop";
import { Dock } from "./Dock";
import { LangCard } from "./LangCard";
import { IdleCard } from "./IdleCard";
import { LockedDonorsCard } from "./LockedDonorsCard";
import { PhoneShareCard } from "./PhoneShareCard";
import { VerifyCard } from "./VerifyCard";
import { Reveal } from "@/components/ui/Reveal";
import { Mark } from "./Mark";
import { Pill } from "./Pill";
import { TopBar } from "./TopBar";

type AttendantViewMode =
  | "home"
  | "idle"
  | "listening"
  | "clarifying"
  | "confirming"
  | "dispatching"
  | "closed";

type AttendantShellProps = {
  mode: AttendantViewMode;
  hospital: HospitalDTO | null;
  interim: string;
  level: number;
  isListening: boolean;
  /** TTS is playing: the orb follows `speakLevel` instead of the mic. */
  isSpeaking: boolean;
  speakLevel: number;
  language: Language;
  /** true until the loader has handed over to the static home mark */
  booting: boolean;
  onLoaderCycle?: () => void;
  onFindBlood: () => void;
  onBackHome: () => void;
  onTapMic: () => void;
  onStop: () => void;
  onReset?: () => void;
  onCancelRequest?: () => void;
  onStartListening?: () => void;
  onSubmitText?: (text: string) => void;
  /** Stop the mic but stay on the Listening/Clarifying screen (keyboard mode). */
  onPauseMic?: () => void;
  /** Hold the mic off (true) or release the hold (false). Used while a Confirming picker is open. */
  onMicHold?: (hold: boolean) => void;
  onLanguageChange?: (l: Language) => void;
  fields?: Partial<RequestFields>;
  askField?: RequiredField | null;
  promptKey?: PromptKey | null;
  showTapGrid?: boolean;
  lastSpoken?: string;
  onTapGroup?: (bloodGroup: BloodGroup) => void;
  onSetFields?: (f: Partial<RequestFields>) => void;
  onYes?: () => void;
  onNo?: () => void;
  request?: RequestDTO | null;
  phoneStep?: PhoneStep;
  pendingPhone?: string | null;
  onSavePhone?: (phone: string) => void;
  /** Shares the verified number through the api when the request is already closed (no machine handler there). */
  onSharePhoneWhenClosed?: (requestId: string, phone: string) => void;
  onSkipPhone?: () => void;
};

function noop() {
  // TODO: implement secondary controls (settings, change location)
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
  isSpeaking,
  speakLevel,
  language,
  booting,
  onLoaderCycle,
  onFindBlood,
  onBackHome,
  onTapMic,
  onStop,
  onReset,
  onCancelRequest,
  onStartListening,
  onSubmitText,
  onPauseMic,
  onMicHold,
  onLanguageChange,
  fields = {},
  askField = null,
  promptKey = null,
  showTapGrid = false,
  lastSpoken = "",
  onTapGroup,
  onSetFields,
  onYes,
  onNo,
  request = null,
  phoneStep = "none",
  pendingPhone = null,
  onSavePhone,
  onSharePhoneWhenClosed,
  onSkipPhone,
}: AttendantShellProps) {
  const [typing, setTyping] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const [phoneOpen, setPhoneOpen] = useState(false);
  const [pendingLang, setPendingLang] = useState<Language>(language);
  // Confirming: which value's picker is shown, whether it is open, its draft, and a count so each opening remounts the picker
  const [editField, setEditField] = useState<EditField>("units");
  const [editOpen, setEditOpen] = useState(false);
  const [editDraft, setEditDraft] = useState<Partial<RequestFields>>({});
  const [editCount, setEditCount] = useState(0);
  // was the mic live when the picker opened? then Cancel (or a no-change Done) turns it back on
  const [editResumeMic, setEditResumeMic] = useState(false);
  // donor details unlock (UI state; the attendant machine is unchanged)
  const [unlock, dispatchUnlock] = useReducer(detailsUnlockReducer, INITIAL_UNLOCK_STATE);
  // which layer the Dispatching back card shows: the verify card while locked, the share-phone card once unlocked
  const [backMode, setBackMode] = useState<"verify" | "phone">("verify");
  // the screen we came from, so Idle can blur back in after another screen (not on first load or Home -> Idle)
  const [prevMode, setPrevMode] = useState(mode);
  const [cameFromOther, setCameFromOther] = useState(false);
  if (prevMode !== mode) {
    setPrevMode(mode);
    setCameFromOther(prevMode !== "home" && prevMode !== "idle");
    if (mode !== "listening" && mode !== "clarifying") setTyping(false);
    if (langOpen) setLangOpen(false);
    if (phoneOpen) setPhoneOpen(false);
    if (editOpen) setEditOpen(false);
    // every route out of a request (New request, Stop, Back) passes through idle; a new one starts at listening
    if (mode === "home" || mode === "idle" || mode === "listening") {
      dispatchUnlock({ type: "RESET" });
      setBackMode("verify");
    }
  }

  const detailsUnlocked = isUnlocked(unlock);
  const verifyOpen = unlock.step === "phone" || unlock.step === "otp";
  const phoneCanSubmit = canSubmitPhoneDigits(unlock.digits);
  // RequestDTO only exposes the masked attendant phone, so the prefill comes from the machine's pendingPhone
  const prefillPhone = pendingPhone ?? null;

  // the simulated SMS auto-read: fills the code digit by digit after ~1.2 s, unless the attendant types
  useOtpAutofill({
    active: unlock.step === "otp" && !unlock.manualOtp,
    code: DEMO_OTP,
    onFill: (value) => dispatchUnlock({ type: "SET_OTP", value, by: "auto" }),
  });

  // latest "share the number" rule, read by the verified effect below
  const shareOnVerifyRef = useRef<(phone: string) => void>(() => {});
  useEffect(() => {
    shareOnVerifyRef.current = (phone: string) => {
      if (mode === "closed") {
        // the machine has no TAP_PHONE handler once closed, so share the number through the api directly
        if (!request || request.attendantPhoneMasked) return;
        onSharePhoneWhenClosed?.(request.id, phone);
        return;
      }
      // TAP_PHONE is only handled while dispatching (and not once the number is saved or being saved)
      if (mode !== "dispatching") return;
      if (phoneStep === "done" || phoneStep === "saving") return;
      if (request?.attendantPhoneMasked) return;
      onSavePhone?.(phone);
    };
  });

  // OTP verified: hold the matched code for a beat so the check reads, then unlock
  useEffect(() => {
    if (unlock.step !== "otp" || !isValidOtp(unlock.otp)) return;
    const id = window.setTimeout(() => dispatchUnlock({ type: "VERIFY" }), 700);
    return () => window.clearTimeout(id);
  }, [unlock.step, unlock.otp]);

  useEffect(() => {
    if (unlock.step === "verified" && unlock.phone) shareOnVerifyRef.current(unlock.phone);
  }, [unlock.step, unlock.phone]);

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
          : mode === "clarifying"
            ? "Clarifying"
            : mode === "confirming"
              ? "Confirming"
              : mode === "dispatching"
                ? "Dispatching"
                : "Closed";

  const openLang = () => {
    setPendingLang(language);
    setTyping(false);
    setLangOpen(true);
    if (mode === "listening" || mode === "clarifying") onPauseMic?.(); // no mic while choosing
  };
  const closeLang = () => {
    setLangOpen(false);
    if (pendingLang !== language) onLanguageChange?.(pendingLang); // re-asks in the new language
    else if (mode === "listening") onTapMic(); // nothing changed: listen again
    else if (mode === "clarifying") onStartListening?.();
  };
  const onLanguageClick = () => (langOpen ? closeLang() : openLang());

  const isConfirming = mode === "confirming";
  const isClarifying = mode === "clarifying";
  const isDispatching = mode === "dispatching";
  const isClosed = mode === "closed";

  // Confirming: a tapped word opens its picker. The mic is held off for as long as the picker is open,
  // so a spoken "haan" cannot confirm mid-edit (also covers an auto-listen that fires after a readback).
  const openEdit = (field: EditField) => {
    setEditField(field);
    setEditDraft(editStartDraft(field, fields));
    setEditCount((n) => n + 1);
    setEditResumeMic(isListening);
    setEditOpen(true);
    onMicHold?.(true);
  };
  // release the hold whenever the picker closes, including a mode change or unmount
  useEffect(() => {
    if (!editOpen) return;
    return () => onMicHold?.(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editOpen]);
  // Done (apply) or Cancel (discard): either way the sentence comes back.
  // A sent patch re-reads the summary and auto-listens after the readback, so the mic is only
  // restarted here when nothing was sent (restarting during a readback races the TTS).
  const closeEdit = (apply: boolean) => {
    setEditOpen(false);
    onMicHold?.(false);
    let sent = false;
    if (apply) {
      const patch = commitPatch(editField, editDraft, fields);
      if (patch) {
        onSetFields?.(patch);
        sent = true;
      }
    }
    if (!sent && editResumeMic && mode === "confirming") onStartListening?.();
  };

  const backIsPhone = backMode === "phone" && (isDispatching || isClosed);

  const topClassName = isConfirming
    ? "top top--confirm"
    : isDispatching
      ? detailsUnlocked
        ? "top dp-top"
        : "top dp-top dp-top--locked"
      : isClosed
        ? "top cls-top"
        : "top top--orb";

  // with a picker open, the back arrow only closes it (discarding the draft)
  const handleBack = editOpen
    ? () => closeEdit(false)
    : mode === "listening"
      ? onStop
      : (onReset ?? onStop);

  const handlePrimaryClick = () => {
    if (langOpen) {
      closeLang();
      return;
    }
    if (isClarifying) {
      if (isListening) onPauseMic?.();
      else onStartListening?.();
      return;
    }
    onStop();
  };

  const dockMode = isConfirming
    ? "confirming"
    : isClarifying
      ? "clarifying"
      : isDispatching
        ? "dispatching"
        : isClosed
          ? "closed"
          : "listening";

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
          // listening, clarifying, confirming, dispatching, and closed share one tree so the bar, card, and dock never remount
          <>
            <div className={topClassName}>
              <TopBar leftKind="back" onLeftClick={handleBack} />
              {isConfirming ? (
                <ConfirmTop hospital={hospital} fields={fields} />
              ) : isDispatching ? (
                <DispatchTop hospital={hospital} request={request} fields={fields} />
              ) : isClosed ? (
                <ClosedTop request={request} />
              ) : (
                <Mark
                  variant="orb"
                  level={isSpeaking ? speakLevel : level}
                  active={isListening || isSpeaking}
                  ariaLabel={isSpeaking ? "Speaking" : undefined}
                />
              )}
            </div>
            <CardSwap
              showBack={
                isDispatching || isClosed
                  ? backIsPhone
                    ? phoneOpen
                    : verifyOpen
                  : isConfirming
                    ? editOpen
                    : langOpen
              }
              front={
                isConfirming ? (
                  <ConfirmCard fields={fields} onEdit={openEdit} />
                ) : isClarifying ? (
                  <ClarifyingCard
                    askField={askField}
                    language={language}
                    typing={typing}
                    spoken={lastSpoken}
                    onTapGroup={(g) => onTapGroup?.(g)}
                    onSubmitText={(t) => {
                      setTyping(false);
                      onSubmitText?.(t);
                    }}
                  />
                ) : isDispatching ? (
                  detailsUnlocked ? (
                    <DispatchCard
                      request={request}
                      phoneStep={phoneStep}
                      attendantPhoneMasked={request?.attendantPhoneMasked ?? null}
                    />
                  ) : (
                    <LockedDonorsCard request={request} />
                  )
                ) : isClosed ? (
                  <ClosedCard request={request} locked={!detailsUnlocked} />
                ) : (
                  <ClarifyingCard
                    askField={null}
                    language={language}
                    typing={typing}
                    spoken={lastSpoken}
                    onTapGroup={(g) => onTapGroup?.(g)}
                    onSubmitText={(t) => {
                      setTyping(false);
                      onSubmitText?.(t);
                    }}
                  />
                )
              }
              back={
                isConfirming ? (
                  <FieldPicker
                    key={editCount}
                    field={editField}
                    draft={editDraft}
                    onDraft={(patch) => setEditDraft((d) => ({ ...d, ...patch }))}
                  />
                ) : backIsPhone ? (
                  <PhoneShareCard
                    phoneStep={phoneStep}
                    pendingPhone={pendingPhone}
                    attendantPhoneMasked={request?.attendantPhoneMasked ?? null}
                    onSavePhone={(p) => onSavePhone?.(p)}
                    onSkipPhone={() => onSkipPhone?.()}
                    onClose={() => setPhoneOpen(false)}
                  />
                ) : isDispatching || isClosed ? (
                  <VerifyCard
                    step={unlock.step}
                    digits={unlock.digits}
                    phone={unlock.phone}
                    otp={unlock.otp}
                    otpError={unlock.otpError}
                    manualOtp={unlock.manualOtp}
                    onDigitsChange={(value) => dispatchUnlock({ type: "SET_DIGITS", value })}
                    onSubmitPhone={() => dispatchUnlock({ type: "SUBMIT_PHONE" })}
                    onOtpChange={(value) => dispatchUnlock({ type: "SET_OTP", value, by: "user" })}
                    onCancel={() => dispatchUnlock({ type: "CANCEL" })}
                  />
                ) : (
                  <LangCard language={language} onPick={setPendingLang} />
                )
              }
            />
            <Dock
              mode={dockMode}
              onYes={onYes}
              onNo={onNo}
              editing={editOpen}
              onEditDone={() => closeEdit(true)}
              onEditCancel={() => closeEdit(false)}
              level={level}
              active={isListening}
              language={language}
              langOpen={langOpen}
              onLanguageClick={onLanguageClick}
              onPrimaryClick={handlePrimaryClick}
              onKeyboardClick={() => {
                if (!typing) onPauseMic?.(); // no mic while typing
                setTyping((v) => !v);
              }}
              bloodBankPhone={hospital?.bloodBankPhone ?? null}
              phoneOpen={phoneOpen}
              phoneShared={phoneStep === "done" || Boolean(request?.attendantPhoneMasked)}
              onSharePhoneClick={() => {
                setBackMode("phone");
                setPhoneOpen((v) => !v);
              }}
              onCancelRequest={onCancelRequest}
              onNewRequest={onReset}
              detailsStep={unlock.step}
              canSubmitPhone={phoneCanSubmit}
              onGetDetails={() => dispatchUnlock({ type: "OPEN_PHONE", prefill: prefillPhone })}
              onSubmitPhone={() => dispatchUnlock({ type: "SUBMIT_PHONE" })}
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
  const { snapshot, send, tapMic, stop, startListening, stopListening, setMicHold, submitText, interim, level, isListening, isSpeaking, speakLevel, lastSpoken } = useAttendant({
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
  } else if (snapshot.matches("clarifying")) {
    mode = "clarifying";
  } else if (snapshot.matches("confirming")) {
    mode = "confirming";
  } else if (snapshot.matches("dispatching")) {
    mode = "dispatching";
  } else {
    mode = "closed";
  }

  const handleReset = () => {
    stop();
    send({ type: "RESET" });
  };

  const handleCancelRequest = () => {
    const requestId = snapshot.context.request?.id;
    if (requestId) {
      void api.cancelRequest(requestId).catch(() => {});
    }
    handleReset();
  };

  return (
    <AttendantShell
      mode={mode}
      hospital={snapshot.context.hospital}
      interim={interim}
      level={level}
      isListening={isListening}
      isSpeaking={isSpeaking}
      speakLevel={speakLevel}
      language={snapshot.context.language}
      booting={!settled}
      onLoaderCycle={() => {
        if (bootReady) setSettled(true);
      }}
      onFindBlood={() => setShowHome(false)}
      onBackHome={() => setShowHome(true)}
      onTapMic={tapMic}
      onStop={stop}
      onReset={handleReset}
      onCancelRequest={handleCancelRequest}
      onStartListening={() => void startListening()}
      onSubmitText={submitText}
      onPauseMic={stopListening}
      onMicHold={setMicHold}
      fields={snapshot.context.fields}
      askField={snapshot.context.askField}
      promptKey={snapshot.context.prompt?.key ?? null}
      showTapGrid={snapshot.context.showTapGrid}
      lastSpoken={lastSpoken}
      onTapGroup={(bloodGroup) => send({ type: "TAP_GROUP", bloodGroup })}
      onSetFields={(fields) => send({ type: "SET_FIELDS", fields })}
      onYes={() => send({ type: "TAP_YES" })}
      onNo={() => send({ type: "TAP_NO" })}
      onLanguageChange={(language) => send({ type: "SET_LANGUAGE", language })}
      request={snapshot.context.request}
      phoneStep={snapshot.context.phoneStep}
      pendingPhone={snapshot.context.pendingPhone}
      onSavePhone={(phone) => send({ type: "TAP_PHONE", phone })}
      onSharePhoneWhenClosed={(requestId, phone) => {
        api.setAttendantPhone(requestId, phone).catch(() => {});
      }}
      onSkipPhone={() => send({ type: "SKIP_PHONE" })}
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
        isSpeaking={false}
        speakLevel={0}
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

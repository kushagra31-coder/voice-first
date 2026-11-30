"use client";
// Glue between the attendant state machine (A03), the browser voice engine (A01), copy (A04) and the API (A05).
// Headless: returns state + actions. Any UI (the /dev harness or the real screens) renders from this.
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { createActor, fromPromise, type SnapshotFrom } from "xstate";
import type { RequestDTO } from "@app/shared";
import type { Api } from "@/lib/api";
import { env } from "@/lib/env";
import type { AttendantEvent, CreateRequestInput, SavePhoneInput } from "../types";
import { listenOnce, startMicLevel, speak, stopSpeaking, type MicLevelHandle, type SttSession } from "../voice";
import { getCopy } from "./copy";
import { computeNextField, mergeFields, parseUtterance, pickBestAlternative } from "./helpers";
import { parsePhone, parseYesNo } from "../parser";
import { attendantMachine } from "./machine";

export type AttendantSnapshot = SnapshotFrom<typeof attendantMachine>;
export type LogEntry = { at: number; kind: "event" | "speak" | "stt" | "api" | "socket" | "error"; text: string };

export type UseAttendantOptions = {
  api: Api;
  /** Hospital slug from the QR link (?h=my-hospital). */
  hospitalSlug?: string | null;
  /** Speak prompts and auto-listen after them. Turn off for silent testing. */
  voice?: boolean;
};

/** Does this text already answer what the current state is waiting for? (Then a short pause ends the turn.) */
function isAnswerComplete(s: AttendantSnapshot, text: string): boolean {
  const c = s.context;
  if (s.matches("listening")) {
    return computeNextField(mergeFields(c.fields, parseUtterance(c, text).fields), []) === null;
  }
  if (s.matches("clarifying")) {
    return c.askField !== null && parseUtterance(c, text).fields[c.askField] !== undefined;
  }
  if (s.matches("confirming")) {
    return parseYesNo(text) !== null || Object.keys(parseUtterance(c, text).fields).length > 0;
  }
  if (s.matches({ dispatching: "live" })) return parseYesNo(text) !== null || parsePhone(text) !== null;
  return text.trim().length > 0; // e.g. hospital name
}

function shouldAutoListen(s: AttendantSnapshot): boolean {
  const c = s.context;
  if (s.matches("idle")) return c.hospital === null && c.hospitals.length > 0;
  if (s.matches("listening") || s.matches("clarifying") || s.matches("confirming")) return true;
  // after dispatch the donor details unlock by typed mobile + OTP (not by voice), so no auto-listen for a phone number
  if (s.matches({ dispatching: "live" })) return false;
  return false;
}

export function useAttendant({ api, hospitalSlug = null, voice = true }: UseAttendantOptions) {
  const [log, setLog] = useState<LogEntry[]>([]);
  const [interim, setInterim] = useState("");
  const [level, setLevel] = useState(0);
  const [isListening, setIsListening] = useState(false);
  const [lastSpoken, setLastSpoken] = useState("");
  /** TTS is playing; `speakLevel` is its synthetic 0..1 level (drives the orb, not the dock waveform). */
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speakLevel, setSpeakLevel] = useState(0);

  const push = useCallback((kind: LogEntry["kind"], text: string) => {
    if (process.env.NODE_ENV !== "production") console.debug(`[${kind}]`, text); // dev: see what the mic really heard
    setLog((l) => [{ at: Date.now(), kind, text }, ...l].slice(0, 200));
  }, []);

  const actor = useMemo(() => {
    const machine = attendantMachine.provide({
      actors: {
        createRequest: fromPromise<RequestDTO, CreateRequestInput>(async ({ input }) => {
          const r = await api.createRequest({
            hospitalSlug: input.hospitalSlug,
            ...input.fields,
            transcript: input.transcript,
            language: input.language,
            location: input.location,
            demoMode: input.demoMode,
          });
          return r;
        }),
        savePhone: fromPromise<RequestDTO, SavePhoneInput>(({ input }) => api.setAttendantPhone(input.requestId, input.phone)),
      },
    });
    return createActor(machine, { input: { demoMode: env.demoMode } });
  }, [api]);

  // Subscribe React to the actor.
  const snapshot = useSyncExternalStore(
    useCallback((cb) => {
      const sub = actor.subscribe(cb);
      return () => sub.unsubscribe();
    }, [actor]),
    () => actor.getSnapshot(),
    () => actor.getSnapshot(),
  );

  useEffect(() => {
    actor.start();
    return () => {
      actor.stop();
    };
  }, [actor]);

  const send = useCallback(
    (e: AttendantEvent) => {
      push("event", e.type + ("text" in e ? `: "${e.text}"` : ""));
      actor.send(e);
    },
    [actor, push],
  );

  // ---- voice: listen once ----
  const sttRef = useRef<SttSession | null>(null);
  const micRef = useRef<MicLevelHandle | null>(null);
  /** Bumped whenever a session ends or is replaced, so a late callback of an old session is ignored. */
  const sessionRef = useRef(0);

  const stopListening = useCallback(() => {
    sessionRef.current += 1;
    sttRef.current?.abort();
    sttRef.current = null;
    micRef.current?.stop();
    micRef.current = null;
    setIsListening(false);
    setLevel(0);
  }, []);

  /** Stops TTS (barge-in) and resets the speaking state at once, without waiting for the utterance to report back. */
  const silence = useCallback(() => {
    stopSpeaking();
    setIsSpeaking(false);
    setSpeakLevel(0);
  }, []);

  /** While held, nothing listens (a picker is open on Confirming: a spoken "haan" must not confirm mid-edit). */
  const micHoldRef = useRef(false);
  const setMicHold = useCallback(
    (hold: boolean) => {
      micHoldRef.current = hold;
      if (hold) stopListening();
    },
    [stopListening],
  );

  const startListening = useCallback(async () => {
    if (micHoldRef.current) return;
    stopListening();
    silence();
    const lang = actor.getSnapshot().context.language;
    setInterim("");
    setIsListening(true);
    const session = sessionRef.current;
    let handled = false; // a final transcript, an error or a noise event already moved the machine on
    let handle: MicLevelHandle;
    try {
      handle = await startMicLevel({
        onLevel: setLevel,
        onNoise: () => {
          push("stt", "noise without speech (3 s)");
          handled = true;
          stopListening();
          send({ type: "NOISE" });
        },
      });
    } catch {
      push("error", "mic permission denied");
      setIsListening(false);
      send({ type: "STT_ERROR", error: "not-allowed" });
      return;
    }
    // the hold may have been set while the mic was opening: release the new handle at once
    if (micHoldRef.current) {
      handle.stop();
      setIsListening(false);
      setLevel(0);
      return;
    }
    micRef.current = handle;
    sttRef.current = listenOnce(lang, {
      isComplete: (text) => isAnswerComplete(actor.getSnapshot(), text),
      onInterim: (t) => {
        setInterim(t);
        micRef.current?.markSpeech();
      },
      onFinal: (text, confidence, alternatives) => {
        if (session !== sessionRef.current) return;
        handled = true;
        const best = pickBestAlternative(actor.getSnapshot().context, alternatives);
        push("stt", `final (${confidence.toFixed(2)}): ${best}${alternatives.length > 1 ? `  [alts: ${alternatives.join(" | ")}]` : ""}`);
        setInterim(best);
        send({ type: "TRANSCRIPT", text: best, confidence });
      },
      onError: (err) => {
        if (err === "aborted" || session !== sessionRef.current) return;
        handled = true;
        push("stt", `error: ${err}`);
        send({ type: "STT_ERROR", error: err });
      },
      onEnd: () => {
        if (session !== sessionRef.current) return; // aborted or replaced: the newer session owns the mic
        micRef.current?.stop();
        micRef.current = null;
        sttRef.current = null;
        setIsListening(false);
        setLevel(0);
        if (!handled) {
          // the browser ended the session without hearing anything: re-ask instead of sitting silent
          push("stt", "ended without speech");
          send({ type: "NOISE" });
        }
      },
    });
  }, [actor, push, send, stopListening, silence]);

  // ---- speak each new prompt, then auto-listen when the machine expects an answer ----
  const promptId = snapshot.context.prompt?.id ?? 0;
  useEffect(() => {
    const s = actor.getSnapshot();
    const p = s.context.prompt;
    if (!p) return;
    const text = getCopy(p.key, s.context.language, p.params);
    setLastSpoken(text);
    push("speak", `[${p.key}] ${text}`);
    if (!voice) return;
    let cancelled = false;
    stopListening();
    setIsSpeaking(true);
    void speak(text, s.context.language, { onLevel: setSpeakLevel }).then(() => {
      if (cancelled) return;
      setIsSpeaking(false);
      setSpeakLevel(0);
      if (shouldAutoListen(actor.getSnapshot())) void startListening();
    });
    return () => {
      cancelled = true;
      setIsSpeaking(false);
      setSpeakLevel(0);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [promptId]);

  // ---- hospital: QR slug, else GPS → nearest; demo mode falls back to the QR/first hospital ----
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const hospitals = await api.listHospitals();
        if (!alive) return;
        send({ type: "HOSPITALS_LOADED", hospitals });
        const fromQr = hospitalSlug ? hospitals.find((h) => h.slug === hospitalSlug) ?? null : null;

        // PLACEHOLDER (for now): no GPS prompt. Hospital = QR link (?h=slug), else the first hospital.
        // TODO: ask for GPS only after "Find blood" is tapped (nearest hospital + 500 m location check) in the final build.
        const location: { lat: number; lng: number } | null = null;
        push("api", "GPS skipped (placeholder hospital)");
        const hospital = fromQr ?? hospitals[0] ?? null;
        send({ type: "HOSPITAL_RESOLVED", hospital, gpsDenied: false, location });
      } catch (e) {
        push("error", `hospital lookup failed: ${(e as Error).message}`);
        send({ type: "HOSPITAL_RESOLVED", hospital: null, gpsDenied: true, location: null });
      }
    })();
    return () => {
      alive = false;
    };
  }, [api, hospitalSlug, push, send]);

  // ---- live updates for the active request ----
  const requestId = snapshot.context.request?.id ?? null;
  useEffect(() => {
    if (!requestId) return;
    push("socket", `subscribe request:${requestId}`);
    return api.subscribe(`request:${requestId}`, {
      onRequestUpdated: (r) => {
        push("socket", `request:updated ${r.status} ${r.confirmedCount}/${r.units}`);
        actor.send({ type: "REQUEST_UPDATED", request: r });
      },
    });
  }, [api, actor, requestId, push]);

  useEffect(() => () => stopListening(), [stopListening]);

  const tapMic = useCallback(() => {
    send({ type: "TAP_MIC" });
    if (actor.getSnapshot().matches("listening")) void startListening();
  }, [actor, send, startListening]);

  const stop = useCallback(() => {
    stopListening();
    silence();
    setInterim("");
    send({ type: "STOP" });
  }, [send, stopListening, silence]);

  /** Typed answer (keyboard button): same path as a perfectly heard transcript. */
  const submitText = useCallback(
    (text: string) => {
      const t = text.trim();
      if (!t) return;
      stopListening();
      silence();
      setInterim(t);
      send({ type: "TRANSCRIPT", text: t, confidence: 1 });
    },
    [send, stopListening, silence],
  );

  return {
    snapshot,
    send,
    log,
    interim,
    level,
    isListening,
    isSpeaking,
    speakLevel,
    lastSpoken,
    tapMic,
    stop,
    submitText,
    startListening,
    stopListening,
    setMicHold,
  };
}

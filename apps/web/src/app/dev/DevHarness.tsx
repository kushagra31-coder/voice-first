"use client";
// DEV HARNESS — not part of the product, intentionally unstyled (UI gate). Tests voice, parser, machine, API and sockets.
import { useEffect, useMemo, useState } from "react";
import { BLOOD_GROUPS, type RequestDTO } from "@app/shared";
import { useAttendant } from "@/features/attendant/useAttendant";
import { parseRequest } from "@/features/parser";
import { isSpeechRecognitionSupported, isSpeechSynthesisSupported } from "@/features/voice";
import { getApi } from "@/lib/get-api";
import { env } from "@/lib/env";

export default function DevHarness() {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  if (!ready) return <p>Loading…</p>;
  return <Harness />;
}

function Harness() {
  const params = useMemo(() => new URLSearchParams(window.location.search), []);
  const mock = params.get("mock") === "1" || process.env.NEXT_PUBLIC_MOCK === "true";
  const api = useMemo(() => getApi(), []);
  const [voice, setVoice] = useState(true);
  const a = useAttendant({ api, hospitalSlug: params.get("h"), voice });
  const s = a.snapshot;
  const c = s.context;

  const [typed, setTyped] = useState("MY Hospital mein 2 unit O negative chahiye, slip 4821");
  const parsed = useMemo(() => parseRequest(typed), [typed]);
  const [manual, setManual] = useState("");

  return (
    <main style={{ fontFamily: "monospace", padding: 12, maxWidth: 900 }}>
      <h1>/dev harness</h1>
      <p>
        <b>Not the product.</b> Backend: {mock ? "MOCK (in-memory)" : env.apiUrl} ·{" "}
        <a href={mock ? "/dev" : "/dev?mock=1&h=my-hospital"}>{mock ? "switch to real API" : "switch to mock"}</a>
        <br />
        STT supported: {String(isSpeechRecognitionSupported())} · TTS supported: {String(isSpeechSynthesisSupported())} · Demo mode:{" "}
        {String(env.demoMode)}
      </p>

      <fieldset>
        <legend>State</legend>
        <div>state: <b>{JSON.stringify(s.value)}</b></div>
        <div>hospital: {c.hospital?.name ?? "—"} {c.gpsDenied ? "(GPS denied)" : ""} · location: {c.location ? `${c.location.lat.toFixed(4)}, ${c.location.lng.toFixed(4)}` : "—"}</div>
        <div>language: {c.language} · askField: {c.askField ?? "—"} · failures: {c.failures} · tap grid: {String(c.showTapGrid)} · phone: {c.phoneStep}</div>
        <div>fields: {JSON.stringify(c.fields)}</div>
        <div>prompt: {c.prompt ? `${c.prompt.key} #${c.prompt.id}` : "—"}</div>
        <div>says: “{a.lastSpoken}”</div>
        {c.error && <div>error: {c.error}</div>}
      </fieldset>

      <fieldset>
        <legend>Controls</legend>
        <button onClick={a.tapMic}>🎤 TAP_MIC</button> <button onClick={() => void a.startListening()}>listen now</button>{" "}
        <button onClick={a.stop}>STOP</button> <button onClick={() => a.send({ type: "TAP_YES" })}>TAP_YES (Haan)</button>{" "}
        <button onClick={() => a.send({ type: "TAP_NO" })}>TAP_NO (Nahi)</button> <button onClick={() => a.send({ type: "SKIP_PHONE" })}>SKIP_PHONE</button>{" "}
        <button onClick={() => a.send({ type: "RESET" })}>RESET</button>{" "}
        <label>
          <input type="checkbox" checked={voice} onChange={(e) => setVoice(e.target.checked)} /> speak + auto-listen
        </label>
        <div>
          listening: {String(a.isListening)} · level: <progress max={1} value={a.level} /> · interim: “{a.interim}”
        </div>
        <div>
          send TRANSCRIPT without mic: <input value={manual} onChange={(e) => setManual(e.target.value)} size={40} />{" "}
          <button onClick={() => { a.send({ type: "TRANSCRIPT", text: manual }); setManual(""); }}>send</button>{" "}
          <button onClick={() => a.send({ type: "NOISE" })}>NOISE</button>
        </div>
        <div>
          simulate hospital:{" "}
          <button onClick={() => a.send({ type: "HOSPITAL_RESOLVED", hospital: c.hospitals[0] ?? null, gpsDenied: false, location: null })}>first hospital</button>{" "}
          <button onClick={() => a.send({ type: "HOSPITAL_RESOLVED", hospital: null, gpsDenied: true, location: null })}>GPS denied</button>
        </div>
      </fieldset>

      {c.showTapGrid && (
        <fieldset>
          <legend>Tap grid (fallback)</legend>
          {BLOOD_GROUPS.map((g) => (
            <button key={g} onClick={() => a.send({ type: "TAP_GROUP", bloodGroup: g })} style={{ margin: 2 }}>
              {g}
            </button>
          ))}
        </fieldset>
      )}

      {c.request && <Donors request={c.request} onRespond={(id, r) => void api.respondToAlert(id, r)} />}

      <fieldset>
        <legend>Parser playground</legend>
        <input value={typed} onChange={(e) => setTyped(e.target.value)} style={{ width: "100%" }} />
        <pre>{JSON.stringify(parsed, null, 2)}</pre>
      </fieldset>

      <fieldset>
        <legend>Log (newest first)</legend>
        <button onClick={() => void api.resetDemo()}>POST /api/demo/reset</button>
        <ol reversed style={{ maxHeight: 300, overflow: "auto" }}>
          {a.log.map((l, i) => (
            <li key={l.at + "-" + i}>
              {new Date(l.at).toLocaleTimeString()} [{l.kind}] {l.text}
            </li>
          ))}
        </ol>
      </fieldset>
    </main>
  );
}

function Donors({ request, onRespond }: { request: RequestDTO; onRespond: (alertId: string, r: "yes" | "no") => void }) {
  return (
    <fieldset>
      <legend>
        Request {request.code} · {request.status} · {request.confirmedCount}/{request.units} · funnel {request.funnel.groupInCity}/
        {request.funnel.within5km}/{request.funnel.eligible}/{request.funnel.alerted}
      </legend>
      <table>
        <tbody>
          {request.alerts.map((al) => (
            <tr key={al.id}>
              <td>{al.donor.name}</td>
              <td>{al.distanceKm} km</td>
              <td>ETA {al.etaMinutes}m</td>
              <td>{al.status}</td>
              <td>{al.phone ?? al.phoneMasked}</td>
              <td>{al.callPlacedAt ? "📞 called" : ""}</td>
              <td>
                {al.status === "sent" && (
                  <>
                    <button onClick={() => onRespond(al.id, "yes")}>Accept</button> <button onClick={() => onRespond(al.id, "no")}>Decline</button>{" "}
                    <a href={`/donor/${al.id}`} target="_blank" rel="noreferrer">donor page</a>
                  </>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </fieldset>
  );
}

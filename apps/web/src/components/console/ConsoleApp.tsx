"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { getApi } from "@/lib/get-api";
import { useConsole } from "@/features/console/useConsole";
import { RequestCard } from "./RequestCard";
import { RequestDetail } from "./RequestDetail";
import "./console.css";

/** Re-renders relative times ("3 min ago") without refetching. */
const TIME_TICK_MS = 15_000;

export function ConsoleApp() {
  const searchParams = useSearchParams();
  const hospitalSlug = searchParams.get("h");
  const isMock = searchParams.get("mock") === "1" || process.env.NEXT_PUBLIC_MOCK === "true";

  const api = useMemo(() => getApi(), []);
  const data = useConsole(api, hospitalSlug);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), TIME_TICK_MS);
    return () => clearInterval(timer);
  }, []);

  // Falls back to the newest request when nothing (or a vanished request) is selected.
  const selected = data.requests.find((r) => r.id === selectedId) ?? data.requests[0] ?? null;

  const hospital = data.hospital;
  const openCount = data.requests.filter((r) => r.status === "pending_verification" || r.status === "alerting" || r.status === "fulfilled").length;

  async function handleSimulate(): Promise<void> {
    const dto = await data.simulate();
    if (dto) setSelectedId(dto.id);
  }

  return (
    <div className="cn-page">
      <header className="cn-top">
        <div className="cn-brand">
          <span className="cn-wordmark">Haan</span>
          {hospital ? (
            <span className="cn-hospital">
              <span className="cn-hospital__name">{hospital.name}</span>
              <span className="cn-hospital__city">{hospital.city}</span>
            </span>
          ) : null}
        </div>
        <div className="cn-live" role="status" aria-live="polite">
          <span className={`cn-dot${data.online ? "" : " is-off"}`} aria-hidden="true" />
          {data.online ? "Live" : "Offline, retrying"}
        </div>
      </header>

      {data.hospitalError ? <p className="cn-banner" role="alert">{data.hospitalError}</p> : null}
      {data.loaded && !hospital && !data.hospitalError ? (
        <p className="cn-banner" role="alert">No hospital found.</p>
      ) : null}

      <main className="cn-main">
        <section className="cn-list" aria-label="Requests">
          <div className="cn-list__head">
            <div>
              <h1 className="cn-title">Requests</h1>
              <p className="cn-muted">{openCount} open</p>
            </div>
            {isMock && hospital ? (
              <button type="button" className="cn-btn cn-btn--ghost" onClick={() => void handleSimulate()}>
                Simulate request
              </button>
            ) : null}
          </div>

          {data.actionError ? <p className="cn-banner" role="alert">{data.actionError}</p> : null}

          {!data.loaded ? (
            <p className="cn-muted">Loading requests…</p>
          ) : data.requests.length === 0 ? (
            <div className="cn-empty">
              <p className="cn-empty__title">No active requests.</p>
              <p className="cn-muted">Requests spoken at this blood bank appear here live.</p>
            </div>
          ) : (
            <div className="cn-cards">
              {data.requests.map((r) => (
                <RequestCard
                  key={r.id}
                  request={r}
                  selected={selected?.id === r.id}
                  busy={data.busyIds.has(r.id)}
                  nowMs={nowMs}
                  onSelect={() => setSelectedId(r.id)}
                  onVerify={() => void data.verify(r.id)}
                />
              ))}
            </div>
          )}
        </section>

        <aside className="cn-detail" aria-label="Request details">
          {selected ? (
            <RequestDetail api={api} request={selected} />
          ) : (
            <div className="cn-detail__inner cn-detail__idle">
              <p className="cn-muted">Select a request to see its donors and log.</p>
            </div>
          )}
        </aside>
      </main>
    </div>
  );
}

"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { ActivityDTO, HospitalDTO, RequestDTO } from "@app/shared";
import type { Api } from "@/lib/api";
import {
  randomSlipId,
  simulatedRequestBody,
  sortNewestFirst,
  upsertRequest,
} from "./consoleModel";

/** Fallback poll interval; live socket updates arrive in between. */
export const CONSOLE_POLL_MS = 5_000;

function messageOf(e: unknown, fallback: string): string {
  return e instanceof Error && e.message ? e.message : fallback;
}

export type ConsoleData = {
  hospital: HospitalDTO | null;
  hospitalError: string | null;
  requests: RequestDTO[];
  /** true after the first request list (success or failure) */
  loaded: boolean;
  /** false when the last poll failed */
  online: boolean;
  actionError: string | null;
  busyIds: ReadonlySet<string>;
  verify: (id: string) => Promise<void>;
  /** Mock-only helper: creates an O-, 2 units, platelets request. Returns it. */
  simulate: () => Promise<RequestDTO | null>;
};

export function useConsole(api: Api, hospitalSlug: string | null): ConsoleData {
  const [hospitals, setHospitals] = useState<HospitalDTO[] | null>(null);
  const [hospitalError, setHospitalError] = useState<string | null>(null);
  const [requests, setRequests] = useState<RequestDTO[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [online, setOnline] = useState(true);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyIds, setBusyIds] = useState<ReadonlySet<string>>(() => new Set());

  useEffect(() => {
    let alive = true;
    api
      .listHospitals()
      .then((list) => {
        if (alive) setHospitals(list);
      })
      .catch((e: unknown) => {
        if (alive) setHospitalError(messageOf(e, "Could not load hospitals"));
      });
    return () => {
      alive = false;
    };
  }, [api]);

  const hospital = useMemo<HospitalDTO | null>(() => {
    if (!hospitals) return null;
    return hospitals.find((h) => h.slug === hospitalSlug) ?? hospitals[0] ?? null;
  }, [hospitals, hospitalSlug]);

  const slug = hospital?.slug ?? null;

  useEffect(() => {
    if (!slug) return;
    let alive = true;

    const load = async (): Promise<void> => {
      try {
        const list = await api.listRequests(slug);
        if (!alive) return;
        setRequests(sortNewestFirst(list));
        setOnline(true);
      } catch {
        if (!alive) return;
        setOnline(false);
      } finally {
        if (alive) setLoaded(true);
      }
    };

    void load();
    const timer = setInterval(() => void load(), CONSOLE_POLL_MS);
    const unsubscribe = api.subscribe(`hospital:${slug}`, {
      onRequestUpdated: (dto) => {
        if (alive) setRequests((prev) => upsertRequest(prev, dto));
      },
    });

    return () => {
      alive = false;
      clearInterval(timer);
      unsubscribe();
    };
  }, [api, slug]);

  const setBusy = useCallback((id: string, busy: boolean) => {
    setBusyIds((prev) => {
      const next = new Set(prev);
      if (busy) next.add(id);
      else next.delete(id);
      return next;
    });
  }, []);

  const verify = useCallback(
    async (id: string): Promise<void> => {
      setActionError(null);
      setBusy(id, true);
      try {
        const dto = await api.verifyRequest(id);
        setRequests((prev) => upsertRequest(prev, dto));
      } catch (e) {
        setActionError(messageOf(e, "Could not verify this slip"));
      } finally {
        setBusy(id, false);
      }
    },
    [api, setBusy],
  );

  const simulate = useCallback(async (): Promise<RequestDTO | null> => {
    if (!slug) return null;
    setActionError(null);
    try {
      const dto = await api.createRequest(simulatedRequestBody(slug, randomSlipId()));
      setRequests((prev) => upsertRequest(prev, dto));
      return dto;
    } catch (e) {
      setActionError(messageOf(e, "Could not create the simulated request"));
      return null;
    }
  }, [api, slug]);

  return {
    hospital,
    hospitalError,
    requests,
    loaded,
    online,
    actionError,
    busyIds,
    verify,
    simulate,
  };
}

/** Event log for one request. Reloads when the request changes (updatedAt). */
export function useRequestActivity(
  api: Api,
  hospitalSlug: string,
  requestId: string,
  updatedAt: string,
): { items: ActivityDTO[]; error: boolean } {
  const [state, setState] = useState<{ key: string; items: ActivityDTO[]; error: boolean }>({
    key: "",
    items: [],
    error: false,
  });
  const key = `${requestId}|${updatedAt}`;

  useEffect(() => {
    let alive = true;
    api
      .listActivity({ hospitalSlug, requestId, limit: 50 })
      .then((items) => {
        if (alive) setState({ key, items, error: false });
      })
      .catch(() => {
        if (alive) setState({ key, items: [], error: true });
      });
    return () => {
      alive = false;
    };
  }, [api, hospitalSlug, requestId, key]);

  // Show nothing for a request whose log has not loaded yet.
  return state.key === key ? { items: state.items, error: state.error } : { items: [], error: false };
}

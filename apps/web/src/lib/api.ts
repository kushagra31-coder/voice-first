import type {
  ActivityDTO,
  BloodGroup,
  ConfigDTO,
  CreateRequestBody,
  DonorAlertDTO,
  DonorDTO,
  HealthDTO,
  HospitalDTO,
  JoinDonorBody,
  NearestHospitalDTO,
  RequestDTO,
  SocketRoom,
  StatsDTO,
} from "@app/shared";
import { subscribeRoom, type RoomHandlers } from "./socket";

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
  }
}

export interface Api {
  health(): Promise<HealthDTO>;
  getConfig(): Promise<ConfigDTO>;
  listHospitals(): Promise<HospitalDTO[]>;
  nearestHospital(lat: number, lng: number): Promise<NearestHospitalDTO>;
  getHospital(slug: string): Promise<HospitalDTO>;
  getStats(slug: string): Promise<StatsDTO>;
  createRequest(body: CreateRequestBody): Promise<RequestDTO>;
  listRequests(hospitalSlug: string): Promise<RequestDTO[]>;
  getRequest(id: string): Promise<RequestDTO>;
  verifyRequest(id: string): Promise<RequestDTO>;
  rejectRequest(id: string): Promise<RequestDTO>;
  cancelRequest(id: string): Promise<RequestDTO>;
  closeRequest(id: string): Promise<RequestDTO>;
  setAttendantPhone(id: string, attendantPhone: string): Promise<RequestDTO>;
  setAlertProgress(alertId: string, progress: "arrived" | "donated"): Promise<RequestDTO>;
  getAlert(alertId: string): Promise<DonorAlertDTO>;
  respondToAlert(alertId: string, response: "yes" | "no"): Promise<DonorAlertDTO>;
  listDonors(q?: { hospitalSlug?: string; bloodGroup?: BloodGroup }): Promise<DonorDTO[]>;
  joinDonor(body: JoinDonorBody): Promise<{ donor: DonorDTO }>;
  listActivity(q: { hospitalSlug: string; requestId?: string; limit?: number }): Promise<ActivityDTO[]>;
  resetDemo(): Promise<{ ok: true }>;
  subscribe(room: SocketRoom, handlers: RoomHandlers): () => void;
}

function buildQuery(entries: ReadonlyArray<readonly [string, string | number | undefined]>): string {
  const params = new URLSearchParams();
  for (const [key, value] of entries) {
    if (value !== undefined) {
      params.set(key, String(value));
    }
  }
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

function extractErrorPayload(body: unknown): { code?: string; message?: string } {
  if (typeof body !== "object" || body === null) return {};
  const maybeError = (body as { error?: unknown }).error;
  if (typeof maybeError !== "object" || maybeError === null) return {};
  const errObj = maybeError as { code?: unknown; message?: unknown };
  return {
    code: typeof errObj.code === "string" ? errObj.code : undefined,
    message: typeof errObj.message === "string" ? errObj.message : undefined,
  };
}

export function createHttpApi(baseUrl: string): Api {
  const base = baseUrl.replace(/\/+$/, "");

  async function request<T>(method: "GET" | "POST", path: string, body?: unknown): Promise<T> {
    const init: RequestInit = { method };
    if (body !== undefined) {
      init.headers = { "Content-Type": "application/json" };
      init.body = JSON.stringify(body);
    }

    let res: Response;
    try {
      res = await fetch(`${base}${path}`, init);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      throw new ApiClientError(0, "NETWORK", message);
    }

    if (!res.ok) {
      let parsed: unknown = null;
      try {
        parsed = await res.json();
      } catch {
        parsed = null;
      }
      const { code, message } = extractErrorPayload(parsed);
      throw new ApiClientError(
        res.status,
        code ?? `HTTP_${res.status}`,
        message ?? (res.statusText || `HTTP ${res.status}`),
      );
    }

    return (await res.json()) as T;
  }

  return {
    health: () => request<HealthDTO>("GET", "/api/health"),
    getConfig: () => request<ConfigDTO>("GET", "/api/config"),
    listHospitals: () => request<HospitalDTO[]>("GET", "/api/hospitals"),
    nearestHospital: (lat, lng) =>
      request<NearestHospitalDTO>("GET", `/api/hospitals/nearest${buildQuery([["lat", lat], ["lng", lng]])}`),
    getHospital: (slug) => request<HospitalDTO>("GET", `/api/hospitals/${encodeURIComponent(slug)}`),
    getStats: (slug) => request<StatsDTO>("GET", `/api/hospitals/${encodeURIComponent(slug)}/stats`),
    createRequest: (body) => request<RequestDTO>("POST", "/api/requests", body),
    listRequests: (hospitalSlug) =>
      request<RequestDTO[]>("GET", `/api/requests${buildQuery([["hospitalSlug", hospitalSlug]])}`),
    getRequest: (id) => request<RequestDTO>("GET", `/api/requests/${encodeURIComponent(id)}`),
    verifyRequest: (id) => request<RequestDTO>("POST", `/api/requests/${encodeURIComponent(id)}/verify`),
    rejectRequest: (id) => request<RequestDTO>("POST", `/api/requests/${encodeURIComponent(id)}/reject`),
    cancelRequest: (id) => request<RequestDTO>("POST", `/api/requests/${encodeURIComponent(id)}/cancel`),
    closeRequest: (id) => request<RequestDTO>("POST", `/api/requests/${encodeURIComponent(id)}/close`),
    setAttendantPhone: (id, attendantPhone) =>
      request<RequestDTO>("POST", `/api/requests/${encodeURIComponent(id)}/attendant-phone`, { attendantPhone }),
    setAlertProgress: (alertId, progress) =>
      request<RequestDTO>("POST", `/api/alerts/${encodeURIComponent(alertId)}/progress`, { progress }),
    getAlert: (alertId) => request<DonorAlertDTO>("GET", `/api/alerts/${encodeURIComponent(alertId)}`),
    respondToAlert: (alertId, response) =>
      request<DonorAlertDTO>("POST", `/api/alerts/${encodeURIComponent(alertId)}/respond`, { response }),
    listDonors: (q) =>
      request<DonorDTO[]>(
        "GET",
        `/api/donors${buildQuery([
          ["hospitalSlug", q?.hospitalSlug],
          ["bloodGroup", q?.bloodGroup],
        ])}`,
      ),
    joinDonor: (body) => request<{ donor: DonorDTO }>("POST", "/api/donors", body),
    listActivity: (q) =>
      request<ActivityDTO[]>(
        "GET",
        `/api/activity${buildQuery([
          ["hospitalSlug", q.hospitalSlug],
          ["requestId", q.requestId],
          ["limit", q.limit],
        ])}`,
      ),
    resetDemo: () => request<{ ok: true }>("POST", "/api/demo/reset"),
    subscribe: (room, handlers) => subscribeRoom(base, room, handlers),
  };
}

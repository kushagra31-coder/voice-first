// OWNER: Adarsh. Agents must NOT edit this file. Make the implementation pass it.
import { afterEach, describe, expect, it, vi } from "vitest";
import type { RequestDTO } from "@app/shared";
import { ApiClientError, createHttpApi } from "./api";
import { createMockApi } from "./mock-api";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function stubFetch(status: number, body: unknown) {
  const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } }));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

describe("createHttpApi", () => {
  const api = createHttpApi("http://api.test");

  it("GETs with the base URL and returns JSON", async () => {
    const f = stubFetch(200, [{ slug: "my-hospital" }]);
    const res = await api.listHospitals();
    expect(res[0]?.slug).toBe("my-hospital");
    expect(f).toHaveBeenCalledWith("http://api.test/api/hospitals", expect.objectContaining({ method: "GET" }));
  });

  it("encodes query params (blood group '+' must become %2B)", async () => {
    const f = stubFetch(200, []);
    await api.listDonors({ hospitalSlug: "my-hospital", bloodGroup: "O+" });
    expect(f.mock.calls[0]![0]).toBe("http://api.test/api/donors?hospitalSlug=my-hospital&bloodGroup=O%2B");
  });

  it("POSTs JSON bodies", async () => {
    const f = stubFetch(201, { id: "r1" });
    await api.createRequest({ hospitalSlug: "my-hospital", bloodGroup: "O-", units: 2, component: "whole_blood", slipId: "4821" });
    const [url, init] = f.mock.calls[0]! as unknown as [string, RequestInit];
    expect(url).toBe("http://api.test/api/requests");
    expect(init.method).toBe("POST");
    expect((init.headers as Record<string, string>)["Content-Type"]).toBe("application/json");
    expect(JSON.parse(init.body as string)).toMatchObject({ slipId: "4821" });
  });

  it("throws ApiClientError with the contract error code", async () => {
    stubFetch(409, { error: { code: "DUPLICATE_REQUEST", message: "Already open" } });
    const err = await api.getRequest("r1").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiClientError);
    expect(err).toMatchObject({ status: 409, code: "DUPLICATE_REQUEST", message: "Already open" });
  });

  it("maps network failures to code NETWORK", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("Failed to fetch"); }));
    const err = await api.health().catch((e: unknown) => e);
    expect(err).toMatchObject({ status: 0, code: "NETWORK" });
  });

  it("hits every contract endpoint with the right method and path", async () => {
    const f = stubFetch(200, {});
    await api.health();
    await api.getConfig();
    await api.nearestHospital(22.71, 75.88);
    await api.getHospital("my-hospital");
    await api.getStats("my-hospital");
    await api.listRequests("my-hospital");
    await api.verifyRequest("r1");
    await api.rejectRequest("r1");
    await api.cancelRequest("r1");
    await api.closeRequest("r1");
    await api.setAttendantPhone("r1", "+919876543210");
    await api.setAlertProgress("a1", "arrived");
    await api.getAlert("a1");
    await api.respondToAlert("a1", "yes");
    await api.joinDonor({ name: "X Y", phone: "+919000000099", bloodGroup: "B+", lastDonated: "gt6m", location: { lat: 1, lng: 2 } });
    await api.listActivity({ hospitalSlug: "my-hospital", limit: 5 });
    await api.resetDemo();
    const calls = f.mock.calls.map((c) => `${(c[1] as RequestInit).method} ${(c[0] as string).replace("http://api.test", "")}`);
    expect(calls).toEqual([
      "GET /api/health",
      "GET /api/config",
      "GET /api/hospitals/nearest?lat=22.71&lng=75.88",
      "GET /api/hospitals/my-hospital",
      "GET /api/hospitals/my-hospital/stats",
      "GET /api/requests?hospitalSlug=my-hospital",
      "POST /api/requests/r1/verify",
      "POST /api/requests/r1/reject",
      "POST /api/requests/r1/cancel",
      "POST /api/requests/r1/close",
      "POST /api/requests/r1/attendant-phone",
      "POST /api/alerts/a1/progress",
      "GET /api/alerts/a1",
      "POST /api/alerts/a1/respond",
      "POST /api/donors",
      "GET /api/activity?hospitalSlug=my-hospital&limit=5",
      "POST /api/demo/reset",
    ]);
  });
});

describe("createMockApi", () => {
  it("runs the demo story: O- at MY Hospital → 3 alerts → 2 accept → fulfilled", async () => {
    vi.useFakeTimers();
    const api = createMockApi();
    const updates: RequestDTO[] = [];

    const hospitals = await api.listHospitals();
    expect(hospitals.map((h) => h.slug)).toContain("my-hospital");

    const req = await api.createRequest({
      hospitalSlug: "my-hospital", bloodGroup: "O-", units: 2, component: "whole_blood", slipId: "4821", demoMode: true,
    });
    const unsubscribe = api.subscribe(`request:${req.id}`, { onRequestUpdated: (r) => updates.push(r) });

    expect(req.status).toBe("alerting");
    expect(req.funnel).toEqual({ groupInCity: 5, within5km: 4, eligible: 3, alerted: 3 });
    expect(req.alerts).toHaveLength(3);
    expect(req.alerts.every((a) => a.status === "sent" && a.phone === null)).toBe(true);

    await api.respondToAlert(req.alerts[0]!.id, "yes");
    await api.respondToAlert(req.alerts[1]!.id, "yes");
    await vi.runAllTimersAsync();

    const last = updates.at(-1)!;
    expect(last.status).toBe("fulfilled");
    expect(last.confirmedCount).toBe(2);
    expect(last.alerts.filter((a) => a.status === "accepted")).toHaveLength(2);
    expect(last.alerts.find((a) => a.status === "accepted")?.phone).toMatch(/^\+91\d{10}$/);
    expect(last.alerts.filter((a) => a.status === "cancelled")).toHaveLength(1);

    unsubscribe();
  });

  it("rejects a duplicate open slip like the real API", async () => {
    const api = createMockApi();
    const body = { hospitalSlug: "my-hospital", bloodGroup: "O-", units: 1, component: "whole_blood", slipId: "1111", demoMode: true } as const;
    await api.createRequest(body);
    await expect(api.createRequest(body)).rejects.toMatchObject({ status: 409, code: "DUPLICATE_REQUEST" });
  });

  it("autoAccept simulates donors accepting on their own", async () => {
    vi.useFakeTimers();
    const api = createMockApi({ autoAccept: true });
    const req = await api.createRequest({ hospitalSlug: "my-hospital", bloodGroup: "O-", units: 2, component: "whole_blood", slipId: "2222", demoMode: true });
    await vi.advanceTimersByTimeAsync(30_000);
    expect((await api.getRequest(req.id)).status).toBe("fulfilled");
  });
});

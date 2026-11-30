import { afterEach, describe, expect, it, vi } from "vitest";
import { createMockApi } from "./mock-api";

afterEach(() => {
  vi.useRealTimers();
});

describe("createMockApi custom auto-accept timings", () => {
  it("respects acceptFirstMs and acceptEveryMs (2 units close at 10 s + 12 s = 22 s)", async () => {
    vi.useFakeTimers();
    const api = createMockApi({ autoAccept: true, acceptFirstMs: 10_000, acceptEveryMs: 12_000 });
    const req = await api.createRequest({
      hospitalSlug: "my-hospital", bloodGroup: "O-", units: 2, component: "whole_blood", slipId: "5555", demoMode: true,
    });

    await vi.advanceTimersByTimeAsync(9_999);
    let current = await api.getRequest(req.id);
    expect(current.confirmedCount).toBe(0);
    expect(current.status).toBe("alerting");

    await vi.advanceTimersByTimeAsync(1);
    current = await api.getRequest(req.id);
    expect(current.confirmedCount).toBe(1);
    expect(current.status).toBe("alerting");

    await vi.advanceTimersByTimeAsync(11_999);
    current = await api.getRequest(req.id);
    expect(current.confirmedCount).toBe(1);
    expect(current.status).toBe("alerting");

    await vi.advanceTimersByTimeAsync(1);
    current = await api.getRequest(req.id);
    expect(current.confirmedCount).toBe(2);
    expect(current.status).toBe("fulfilled");
  });
});

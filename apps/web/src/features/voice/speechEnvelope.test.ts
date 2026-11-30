import { describe, expect, it } from "vitest";
import { speechEnvelope } from "./pure";

describe("speechEnvelope", () => {
  it("stays within 0..1 across many times, with and without boundaries", () => {
    for (let t = 0; t < 5000; t += 7) {
      for (const since of [null, 0, 30, 200, 1000]) {
        const v = speechEnvelope(t, since);
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(1);
      }
    }
  });

  it("is deterministic for the same input", () => {
    expect(speechEnvelope(1234, 56)).toBe(speechEnvelope(1234, 56));
    expect(speechEnvelope(99, null)).toBe(speechEnvelope(99, null));
  });

  it("pulses higher right after a boundary than long after", () => {
    const t = 2000;
    expect(speechEnvelope(t, 0)).toBeGreaterThan(speechEnvelope(t, 1000));
    expect(speechEnvelope(t, 0)).toBeGreaterThan(speechEnvelope(t, null));
  });

  it("works with null (no boundary events ever) and keeps the base wobble alive", () => {
    const samples = Array.from({ length: 200 }, (_, i) => speechEnvelope(i * 10, null));
    const min = Math.min(...samples);
    const max = Math.max(...samples);
    expect(min).toBeGreaterThanOrEqual(0.2);
    expect(max).toBeLessThanOrEqual(0.8);
    expect(max - min).toBeGreaterThan(0.2); // visibly moving, not flat
  });

  it("ignores a negative time since boundary as no pulse", () => {
    expect(speechEnvelope(500, -10)).toBe(speechEnvelope(500, null));
  });
});

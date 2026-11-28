// OWNER: Adarsh. Agents must NOT edit this file. Make the implementation pass it.
import { describe, expect, it } from "vitest";
import { createNoiseDetector, isLowConfidence, pickVoice, rms, sttLang, type VoiceLike } from "./pure";

describe("isLowConfidence", () => {
  it.each([
    [undefined, false],
    [0, false], // Chrome often reports 0 = unknown
    [0.5, true],
    [0.749, true],
    [0.75, false],
    [0.95, false],
  ] as const)("%s → %s", (c, low) => expect(isLowConfidence(c)).toBe(low));
});

describe("rms", () => {
  it("is 0 for silence", () => expect(rms(new Float32Array(128))).toBe(0));
  it("is 1 for full-scale square wave", () => {
    const a = new Float32Array(128).map((_, i) => (i % 2 ? 1 : -1));
    expect(rms(a)).toBeCloseTo(1, 5);
  });
  it("handles empty input", () => expect(rms(new Float32Array(0))).toBe(0));
});

describe("createNoiseDetector", () => {
  it("fires once after 3 s of loud audio with no speech", () => {
    const d = createNoiseDetector({ threshold: 0.1, windowMs: 3000 });
    expect(d.push(0.3, 0, false)).toBe(false);
    expect(d.push(0.3, 1500, false)).toBe(false);
    expect(d.push(0.3, 3000, false)).toBe(true);
    expect(d.push(0.3, 3500, false)).toBe(false); // fires only once until reset
  });
  it("resets when speech is detected or audio is quiet", () => {
    const d = createNoiseDetector({ threshold: 0.1, windowMs: 3000 });
    d.push(0.3, 0, false);
    d.push(0.3, 2000, true); // speech → reset
    expect(d.push(0.3, 3000, false)).toBe(false);
    d.push(0.01, 3500, false); // quiet → reset
    expect(d.push(0.3, 6000, false)).toBe(false);
    expect(d.push(0.3, 9000, false)).toBe(true);
  });
  it("reset() re-arms the detector", () => {
    const d = createNoiseDetector({ threshold: 0.1, windowMs: 1000 });
    d.push(0.5, 0, false);
    expect(d.push(0.5, 1000, false)).toBe(true);
    d.reset();
    d.push(0.5, 2000, false);
    expect(d.push(0.5, 3000, false)).toBe(true);
  });
});

describe("sttLang", () => {
  it.each([
    ["hi", "hi-IN"],
    ["mr", "mr-IN"],
    ["gu", "gu-IN"],
    ["en", "en-IN"],
  ] as const)("%s → %s", (l, code) => expect(sttLang(l)).toBe(code));
});

describe("pickVoice", () => {
  const v = (lang: string, name: string, localService = true): VoiceLike => ({ lang, name, localService });
  const voices = [v("en-US", "Samantha"), v("en-IN", "Rishi"), v("hi-IN", "Lekha", false), v("hi-IN", "Google हिन्दी", true)];

  it("prefers an exact language match, local voices first", () => {
    expect(pickVoice(voices, "hi")?.name).toBe("Google हिन्दी");
  });
  it("matches regardless of separator/case (hi_IN, HI-in)", () => {
    expect(pickVoice([v("hi_IN", "X")], "hi")?.name).toBe("X");
  });
  it("falls back to a Hindi voice for Marathi and Gujarati", () => {
    expect(pickVoice(voices, "mr")?.lang).toBe("hi-IN");
    expect(pickVoice(voices, "gu")?.lang).toBe("hi-IN");
  });
  it("uses en-IN for English, then any English", () => {
    expect(pickVoice(voices, "en")?.name).toBe("Rishi");
    expect(pickVoice([v("en-GB", "Daniel")], "en")?.name).toBe("Daniel");
  });
  it("returns null when nothing fits", () => {
    expect(pickVoice([v("fr-FR", "Amelie")], "hi")).toBeNull();
    expect(pickVoice([], "en")).toBeNull();
  });
});

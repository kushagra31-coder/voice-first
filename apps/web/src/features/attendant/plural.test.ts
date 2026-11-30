import { describe, expect, it } from "vitest";
import { plural } from "./viewModel";

describe("plural", () => {
  it("uses the singular only for exactly 1", () => {
    expect(plural(1, "donor", "donors")).toBe("donor");
    expect(`${1} ${plural(1, "donor", "donors")} confirmed`).toBe("1 donor confirmed");
  });

  it("uses the plural for 0 and for 2 or more", () => {
    expect(plural(0, "donor", "donors")).toBe("donors");
    expect(plural(2, "donor", "donors")).toBe("donors");
    expect(`${3} ${plural(3, "donor", "donors")} confirmed`).toBe("3 donors confirmed");
  });
});

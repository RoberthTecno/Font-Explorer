import { describe, expect, it } from "vitest";
import { isTheme, resolveTheme } from "./theme";

describe("theme", () => {
  it("light and dark are fixed; system follows Windows", () => {
    expect(resolveTheme("light", true)).toBe("light");
    expect(resolveTheme("dark", false)).toBe("dark");
    expect(resolveTheme("system", true)).toBe("dark");
    expect(resolveTheme("system", false)).toBe("light");
  });
  it("only accepts the three known values", () => {
    expect(isTheme("dark")).toBe(true);
    expect(isTheme("neon")).toBe(false);
    expect(isTheme(undefined)).toBe(false);
  });
});

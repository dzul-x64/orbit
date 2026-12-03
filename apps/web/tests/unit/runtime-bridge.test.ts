import { describe, expect, it } from "bun:test";
import { cssVars, deg, percent, px, scalar } from "../../src/styles/runtime-bridge";

describe("STY-05 typed runtime CSS variable bridge", () => {
  it("formats finite percentages, pixels, degrees, and scalars deterministically", () => {
    expect(percent(25)).toBe("25%");
    expect(percent(-10)).toBe("0%");
    expect(percent(140)).toBe("100%");
    expect(percent(Number.NaN)).toBe("0%");

    expect(px(42.126)).toBe("42.13px");
    expect(px(-15)).toBe("-15px");
    expect(px(Number.POSITIVE_INFINITY)).toBe("0px");

    expect(deg(180)).toBe("180deg");
    expect(deg(Number.NaN)).toBe("0deg");

    expect(scalar(0.5)).toBe("0.5");
    expect(scalar(2)).toBe("1");
    expect(scalar(-1)).toBe("0");
  });

  it("constructs allowed custom-property objects without casts", () => {
    const vars = cssVars({
      "--orbit-event-top": percent(10),
      "--orbit-event-height": percent(20),
      "--orbit-spin-deg": deg(180),
      "--vol": percent(45),
    });
    expect(vars).toEqual({
      "--orbit-event-top": "10%",
      "--orbit-event-height": "20%",
      "--orbit-spin-deg": "180deg",
      "--vol": "45%",
    });
  });
});

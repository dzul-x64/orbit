import { css, cva } from "../../styled-system/css";
import { cssVars, deg, percent, px } from "../../src/styles/runtime-bridge";

// Positive contract: typed tokens, semantic tokens, conditions, variants, and runtime bridge compile cleanly.
export const validCard = css({
  display: "grid",
  bg: "bg.workspaceSurface",
  color: "text.workspace",
  borderColor: "border.workspace",
  borderWidth: "hair",
  borderStyle: "solid",
  padding: "4",
  fontFamily: "body",
  _workspaceMobile: {
    padding: "3",
  },
});

export const validButton = cva({
  base: {
    display: "inline-flex",
    minHeight: "tap",
    fontFamily: "body",
  },
  variants: {
    tone: {
      primary: { bg: "orbit.gold", color: "orbit.ink" },
      neutral: { bg: "ws.buttonBg", color: "text.workspace" },
    },
  },
  defaultVariants: { tone: "neutral" },
});

export const validClass = validButton({ tone: "primary" });
export const validBridgeStyle = cssVars({
  "--orbit-event-top": percent(12.5),
  "--orbit-label-x": px(48),
  "--orbit-spin-deg": deg(180),
});

// Negative contracts: every invalid token, property value, or variant MUST fail tsc.
export const invalidColorToken = css({
  // @ts-expect-error raw/unknown color token rejected by strictTokens
  color: "orbit.nonexistent",
});

export const invalidRawHex = css({
  // @ts-expect-error raw hex literal rejected by strictTokens
  backgroundColor: "#123456",
});

export const invalidSpacing = css({
  // @ts-expect-error untyped pixel spacing rejected by strictTokens
  padding: "17px",
});

export const invalidDisplay = css({
  // @ts-expect-error invalid display keyword rejected by strictPropertyValues
  display: "orbital-grid",
});

export const invalidVariant = validButton({
  // @ts-expect-error invalid variant value rejected by cva typing
  tone: "neon",
});

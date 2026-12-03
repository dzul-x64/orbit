import { css } from "../../styled-system/css";

export const demoChooserSection = css({
  display: "grid",
  gap: "4",
  maxWidth: "chooserMax",
  padding: "4",
  marginInline: "auto",
});

export const demoAccountsGrid = css({
  display: "grid",
  gap: "3",
  gridTemplateColumns: "repeat(auto-fit, minmax(min(9.75rem, 100%), 1fr))",
});

const demoButtonBase = {
  display: "grid",
  alignContent: "center",
  gap: "1",
  textAlign: "left",
  paddingBlock: "3",
  paddingInline: "4",
  borderWidth: "hair",
  borderStyle: "solid",
  borderColor: "border.control",
  color: "text.primary",
  backgroundColor: "bg.surface",
  borderRadius: "none",
  minHeight: "tap",
  _hover: {
    borderColor: "border.accent",
  },
} as const;

export const demoAccountButton = css(demoButtonBase);

export const demoAccountRole = css({
  fontFamily: "display",
  color: "orbit.gold",
});

export const demoAccountName = css({
  fontSize: "0.875rem",
  color: "text.muted",
});

export const demoResetButton = css({
  ...demoButtonBase,
  justifySelf: "start",
});

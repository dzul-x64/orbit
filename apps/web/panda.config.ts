// @impl:PORT-06
import { defineConfig } from "@pandacss/dev";
import { pandaConditions } from "./src/styles/breakpoints";
import { orbitSemanticTokens, orbitTokens } from "./src/styles/tokens";

const htmlBodyStyles = {
  colorScheme: "dark",
  backgroundColor: "#14110F",
  color: "#F3EAD6",
  fontFamily: '"Inter Variable", system-ui, sans-serif',
  fontSize: "15px",
  lineHeight: "1.55",
  scrollbarWidth: "thin",
  scrollbarColor: "#51483B #14110F",
};

export default defineConfig({
  jsxFramework: "solid",
  preflight: true,
  prefix: "orbit",
  strictTokens: true,
  strictPropertyValues: true,
  conditions: {
    extend: pandaConditions,
  },
  theme: {
    tokens: orbitTokens,
    semanticTokens: orbitSemanticTokens,
    keyframes: {
      wipe: {
        "0%": { transform: "translateX(-125%) skew(-15deg)", opacity: 1 },
        "47%": { transform: "translateX(0) skew(-15deg)", opacity: 1 },
        "100%": { transform: "translateX(125%) skew(-15deg)", opacity: 1 },
      },
      planetRevolve: {
        from: { transform: "rotate(var(--angle))" },
        to: { transform: "rotate(calc(var(--angle) + 360deg))" },
      },
      revolve: {
        to: { transform: "rotate(360deg)" },
      },
      breathe: {
        "50%": { opacity: 0.5, transform: "scale(1.04)" },
      },
      slam: {
        from: { transform: "translate(-100px, 20px) rotate(-7deg)", opacity: 0 },
        to: { transform: "none", opacity: 1 },
      },
      enter: {
        from: { opacity: 0, transform: "translateY(15px)" },
        to: { opacity: 1, transform: "translateY(0)" },
      },
      slide: {
        from: { transform: "translateX(100%)" },
        to: { transform: "translateX(0)" },
      },
      pubPanelBounceIn: {
        "0%": { opacity: 0, transform: "translateY(-18px) scaleY(0.92)" },
        "45%": { opacity: 1, transform: "translateY(7px) scaleY(1.02)" },
        "68%": { opacity: 1, transform: "translateY(-3px) scaleY(0.99)" },
        "84%": { opacity: 1, transform: "translateY(1.5px) scaleY(1.004)" },
        "100%": { opacity: 1, transform: "translateY(0) scaleY(1)" },
      },
    },
  },
  globalCss: {
    html: htmlBodyStyles,
    body: {
      ...htmlBodyStyles,
      minWidth: "0",
      margin: "0",
    },
    "*": { boxSizing: "border-box" },
    "*::before": { boxSizing: "border-box" },
    "*::after": { boxSizing: "border-box" },
    button: { font: "inherit", minHeight: "44px", cursor: "pointer" },
    input: { fontFamily: "inherit" },
    select: { fontFamily: "inherit" },
    textarea: { fontFamily: "inherit" },
    ":is(a[href], button, summary, select, input[type='radio'], input[type='checkbox'], label[for]):not(:disabled, [aria-disabled='true'])": {
      cursor: "pointer",
    },
    ":is(button, select, input):is(:disabled, [aria-disabled='true'])": {
      cursor: "not-allowed",
      opacity: 0.5,
    },
    "a:focus-visible, button:focus-visible, summary:focus-visible, input:focus-visible, select:focus-visible, textarea:focus-visible": {
      outline: "2px solid var(--orbit-colors-orbit-paper)",
      outlineOffset: "3px",
    },
    h1: { margin: 0 },
    h2: { margin: 0 },
    h3: { margin: 0 },
    p: { margin: 0 },
    a: { color: "inherit" },
    "@media (prefers-reduced-motion: reduce)": {
      "*": { animation: "none", transition: "none" },
      html: { scrollBehavior: "auto" },
    },
  },
  include: ["./src/**/*.{ts,tsx}"],
  exclude: ["./src/prototype/**"],
  outdir: "styled-system",
});

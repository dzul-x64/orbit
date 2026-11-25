// @impl:PORT-06
import { defineConfig } from "@pandacss/dev";

const htmlBodyStyles = {
  colorScheme: "dark",
  backgroundColor: "#14110F",
  color: "#F3EAD6",
  fontFamily: ["Inter Variable", "system-ui", "sans-serif"],
  fontSize: "15px",
  lineHeight: "1.55",
};

export default defineConfig({
  jsxFramework: "solid",
  preflight: true,
  prefix: "orbit",
  theme: {
    tokens: {
      colors: {
        orbit: {
          gold: { value: "#C0A146" },
          ink: { value: "#1F1A17" },
          red: { value: "#DA251C" },
          paper: { value: "#F3EAD6" },
          muted: { value: "#B5A99A" },
          line: { value: "#51483B" },
          surface: { value: "#29231E" },
          green: { value: "#34D399" },
          warn: { value: "#FBBF24" },
          danger: { value: "#F87171" },
          info: { value: "#60A5FA" },
          background: { value: "#14110F" },
          header: { value: "#191512" },
          input: { value: "#171411" },
        },
      },
      fonts: {
        display: { value: ["Oxanium Variable", "Arial Black", "Arial", "sans-serif"] },
        body: { value: ["Inter Variable", "system-ui", "sans-serif"] },
      },
    },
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
    },
  },
  globalCss: {
    html: htmlBodyStyles,
    body: htmlBodyStyles,
    "*": { boxSizing: "border-box" },
    "*::before": { boxSizing: "border-box" },
    "*::after": { boxSizing: "border-box" },
    button: { fontFamily: "inherit", minHeight: "44px", cursor: "pointer" },
    input: { fontFamily: "inherit" },
    select: { fontFamily: "inherit" },
    textarea: { fontFamily: "inherit" },
    "button:focus-visible": {
      outline: "2px solid var(--orbit-colors-orbit-paper)",
      outlineOffset: "4px",
    },
    "button:disabled": { cursor: "not-allowed", opacity: 0.5 },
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
  exclude: [],
  outdir: "styled-system",
});

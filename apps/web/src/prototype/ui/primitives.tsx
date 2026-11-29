// @impl:PORT-08
import type { JSX } from "@solidjs/web";
import { css, cva, cx } from "../../../styled-system/css";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

export interface OrbitButtonProps {
  label: string;
  action?: string;
  variant?: ButtonVariant;
  class?: string;
  disabled?: boolean;
  ariaLabel?: string;
}

const focusRing = {
  boxShadow: "inset 0 0 0 2px var(--orbit-colors-orbit-paper)",
  outline: "none",
};

const orbitButton = cva({
  base: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    minHeight: "44px",
    borderWidth: "0",
    borderStyle: "solid",
    cursor: "pointer",
    fontFamily: "inherit",
    transitionProperty: "background-color, color, transform",
    transitionDuration: "120ms",
    transitionTimingFunction: "ease",
  },
  variants: {
    variant: {
      primary: {
        bg: "orbit.gold",
        color: "orbit.ink",
        fontWeight: "850",
        letterSpacing: ".03em",
        padding: "12px 22px",
        clipPath: "polygon(0 0,100% 0,100% 68%,94% 100%,0 100%)",
        "&:hover": {
          bg: "orbit.paper",
          transform: "translateY(-2px)",
        },
        "&:focus-visible": focusRing,
      },
      secondary: {
        bg: "transparent",
        borderWidth: "1px",
        borderStyle: "solid",
        borderColor: "#7a694b",
        color: "orbit.paper",
        fontWeight: "600",
        letterSpacing: ".03em",
        padding: "10px 18px",
        "&:hover": {
          bg: "#3b3024",
        },
        "&:focus-visible": focusRing,
      },
      ghost: {
        bg: "transparent",
        color: "orbit.muted",
        fontWeight: "600",
        letterSpacing: ".03em",
        padding: "10px 14px",
        "&:hover": {
          bg: "orbit.gold",
          color: "orbit.ink",
        },
        "&:focus-visible": focusRing,
      },
      danger: {
        bg: "#b91c16",
        color: "white",
        fontWeight: "850",
        letterSpacing: ".03em",
        padding: "12px 22px",
        clipPath: "polygon(0 0,100% 0,100% 68%,94% 100%,0 100%)",
        "&:hover": {
          bg: "#8e1510",
        },
        "&:focus-visible": focusRing,
      },
    },
  },
  defaultVariants: { variant: "primary" },
});

export function OrbitButton(props: OrbitButtonProps): JSX.Element {
  return (
    <button
      type="button"
      disabled={props.disabled}
      aria-label={props.ariaLabel}
      data-action={props.action}
      class={cx(orbitButton({ variant: props.variant }), props.class)}
    >
      {props.label}
    </button>
  );
}

const panel = css({
  bg: "orbit.surface",
  borderWidth: "1px",
  borderStyle: "solid",
  borderColor: "orbit.line",
  padding: "20px",
  minWidth: 0,
});

export function Panel(props: { children: JSX.Element; class?: string }): JSX.Element {
  return <div class={cx(panel, props.class)}>{props.children}</div>;
}

type MetricTone = "gold" | "warn" | "info" | "green" | "red";

const metric = css({
  borderTopWidth: "2px",
  borderTopStyle: "solid",
  borderTopColor: "orbit.gold",
  bg: "orbit.surface",
  padding: "18px",
  clipPath: "polygon(0 0,100% 0,100% 85%,94% 100%,0 100%)",
});

const metricLabel = css({
  fontSize: "12px",
  color: "orbit.muted",
});

const metricValue = cva({
  base: {
    fontFamily: "display",
    fontSize: "38px",
    fontWeight: "800",
    letterSpacing: "-.08em",
    color: "orbit.gold",
  },
  variants: {
    tone: {
      gold: { color: "orbit.gold" },
      warn: { color: "orbit.warn" },
      info: { color: "orbit.info" },
      green: { color: "orbit.green" },
      red: { color: "orbit.red" },
    },
  },
  defaultVariants: { tone: "gold" },
});

export function Metric(props: {
  label: string;
  value: string | number;
  tone?: MetricTone;
}): JSX.Element {
  return (
    <div class={metric}>
      <p class={metricLabel}>{props.label}</p>
      <p class={metricValue({ tone: props.tone })}>{props.value}</p>
    </div>
  );
}

const listRow = css({
  display: "flex",
  justifyContent: "space-between",
  gap: "12px",
  borderBottomWidth: "1px",
  borderBottomStyle: "solid",
  borderBottomColor: "orbit.line",
  padding: "16px 0",
  "&:last-child": {
    borderBottomWidth: "0",
  },
});

const listRowDescription = css({
  fontSize: "13px",
  color: "orbit.muted",
  marginTop: "4px",
});

export function ListRow(props: {
  title: string;
  description?: string;
  action?: JSX.Element;
  children?: JSX.Element;
}): JSX.Element {
  return (
    <div class={listRow}>
      <div>
        <strong>{props.title}</strong>
        {props.description && <p class={listRowDescription}>{props.description}</p>}
        {props.children}
      </div>
      {props.action}
    </div>
  );
}

const pill = css({
  display: "inline-block",
  padding: "4px 8px",
  fontSize: "11px",
  color: "orbit.gold",
  borderWidth: "1px",
  borderStyle: "solid",
  borderColor: "#c0a14666",
});

export function Pill(props: { children: JSX.Element }): JSX.Element {
  return <span class={pill}>{props.children}</span>;
}

const field = css({
  display: "grid",
  gap: "6px",
  margin: "10px 0",
});

const fieldLabel = css({
  fontSize: "13px",
  color: "orbit.muted",
});

const errorText = css({
  color: "orbit.danger",
  margin: "8px 0",
  overflowWrap: "anywhere",
  "&:empty": {
    display: "none",
  },
});

export function Field(props: {
  id: string;
  label: string;
  children: JSX.Element;
  error?: string;
}): JSX.Element {
  return (
    <div class={field}>
      <label for={props.id} class={fieldLabel}>
        {props.label}
      </label>
      {props.children}
      {props.error ? (
        <p id={`${props.id}-error`} class={cx("error-text", errorText)} role="alert">
          {props.error}
        </p>
      ) : null}
    </div>
  );
}

const iconButton = css({
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  minWidth: "44px",
  minHeight: "44px",
  bg: "transparent",
  color: "orbit.muted",
  padding: "10px 14px",
  borderWidth: "0",
  borderStyle: "solid",
  cursor: "pointer",
  fontFamily: "inherit",
  "&:hover": {
    color: "orbit.gold",
  },
  "&:focus-visible": focusRing,
});

export function IconButton(props: {
  label: string;
  action: string;
  children: JSX.Element;
  class?: string;
}): JSX.Element {
  return (
    <button
      type="button"
      aria-label={props.label}
      data-action={props.action}
      class={cx(iconButton, props.class)}
    >
      {props.children}
    </button>
  );
}

const mono = css({
  fontFamily: "body",
  fontSize: "11px",
  lineHeight: "1.4",
  letterSpacing: ".09em",
  textTransform: "uppercase",
  fontWeight: "700",
});

export function Mono(props: { children: JSX.Element; class?: string }): JSX.Element {
  return <span class={cx(mono, props.class)}>{props.children}</span>;
}

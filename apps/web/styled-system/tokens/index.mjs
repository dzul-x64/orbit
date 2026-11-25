const tokens = {
  "colors.orbit.gold": {
    "value": "#C0A146",
    "variable": "var(--orbit-colors-orbit-gold)"
  },
  "colors.orbit.ink": {
    "value": "#1F1A17",
    "variable": "var(--orbit-colors-orbit-ink)"
  },
  "colors.orbit.red": {
    "value": "#DA251C",
    "variable": "var(--orbit-colors-orbit-red)"
  },
  "colors.orbit.paper": {
    "value": "#F3EAD6",
    "variable": "var(--orbit-colors-orbit-paper)"
  },
  "colors.orbit.muted": {
    "value": "#B5A99A",
    "variable": "var(--orbit-colors-orbit-muted)"
  },
  "colors.orbit.line": {
    "value": "#51483B",
    "variable": "var(--orbit-colors-orbit-line)"
  },
  "colors.orbit.surface": {
    "value": "#29231E",
    "variable": "var(--orbit-colors-orbit-surface)"
  },
  "colors.orbit.green": {
    "value": "#34D399",
    "variable": "var(--orbit-colors-orbit-green)"
  },
  "colors.orbit.warn": {
    "value": "#FBBF24",
    "variable": "var(--orbit-colors-orbit-warn)"
  },
  "colors.orbit.danger": {
    "value": "#F87171",
    "variable": "var(--orbit-colors-orbit-danger)"
  },
  "colors.orbit.info": {
    "value": "#60A5FA",
    "variable": "var(--orbit-colors-orbit-info)"
  },
  "colors.orbit.background": {
    "value": "#14110F",
    "variable": "var(--orbit-colors-orbit-background)"
  },
  "colors.orbit.header": {
    "value": "#191512",
    "variable": "var(--orbit-colors-orbit-header)"
  },
  "colors.orbit.input": {
    "value": "#171411",
    "variable": "var(--orbit-colors-orbit-input)"
  },
  "fonts.display": {
    "value": "Oxanium Variable, Arial Black, Arial, sans-serif",
    "variable": "var(--orbit-fonts-display)"
  },
  "fonts.body": {
    "value": "Inter Variable, system-ui, sans-serif",
    "variable": "var(--orbit-fonts-body)"
  },
  "breakpoints.sm": {
    "value": "640px",
    "variable": "var(--orbit-breakpoints-sm)"
  },
  "breakpoints.md": {
    "value": "768px",
    "variable": "var(--orbit-breakpoints-md)"
  },
  "breakpoints.lg": {
    "value": "1024px",
    "variable": "var(--orbit-breakpoints-lg)"
  },
  "breakpoints.xl": {
    "value": "1280px",
    "variable": "var(--orbit-breakpoints-xl)"
  },
  "breakpoints.2xl": {
    "value": "1536px",
    "variable": "var(--orbit-breakpoints-2xl)"
  },
  "sizes.breakpoint-sm": {
    "value": "640px",
    "variable": "var(--orbit-sizes-breakpoint-sm)"
  },
  "sizes.breakpoint-md": {
    "value": "768px",
    "variable": "var(--orbit-sizes-breakpoint-md)"
  },
  "sizes.breakpoint-lg": {
    "value": "1024px",
    "variable": "var(--orbit-sizes-breakpoint-lg)"
  },
  "sizes.breakpoint-xl": {
    "value": "1280px",
    "variable": "var(--orbit-sizes-breakpoint-xl)"
  },
  "sizes.breakpoint-2xl": {
    "value": "1536px",
    "variable": "var(--orbit-sizes-breakpoint-2xl)"
  },
  "colors.colorPalette.gold": {
    "value": "var(--orbit-colors-color-palette-gold)",
    "variable": "var(--orbit-colors-color-palette-gold)"
  },
  "colors.colorPalette.ink": {
    "value": "var(--orbit-colors-color-palette-ink)",
    "variable": "var(--orbit-colors-color-palette-ink)"
  },
  "colors.colorPalette.red": {
    "value": "var(--orbit-colors-color-palette-red)",
    "variable": "var(--orbit-colors-color-palette-red)"
  },
  "colors.colorPalette.paper": {
    "value": "var(--orbit-colors-color-palette-paper)",
    "variable": "var(--orbit-colors-color-palette-paper)"
  },
  "colors.colorPalette.muted": {
    "value": "var(--orbit-colors-color-palette-muted)",
    "variable": "var(--orbit-colors-color-palette-muted)"
  },
  "colors.colorPalette.line": {
    "value": "var(--orbit-colors-color-palette-line)",
    "variable": "var(--orbit-colors-color-palette-line)"
  },
  "colors.colorPalette.surface": {
    "value": "var(--orbit-colors-color-palette-surface)",
    "variable": "var(--orbit-colors-color-palette-surface)"
  },
  "colors.colorPalette.green": {
    "value": "var(--orbit-colors-color-palette-green)",
    "variable": "var(--orbit-colors-color-palette-green)"
  },
  "colors.colorPalette.warn": {
    "value": "var(--orbit-colors-color-palette-warn)",
    "variable": "var(--orbit-colors-color-palette-warn)"
  },
  "colors.colorPalette.danger": {
    "value": "var(--orbit-colors-color-palette-danger)",
    "variable": "var(--orbit-colors-color-palette-danger)"
  },
  "colors.colorPalette.info": {
    "value": "var(--orbit-colors-color-palette-info)",
    "variable": "var(--orbit-colors-color-palette-info)"
  },
  "colors.colorPalette.background": {
    "value": "var(--orbit-colors-color-palette-background)",
    "variable": "var(--orbit-colors-color-palette-background)"
  },
  "colors.colorPalette.header": {
    "value": "var(--orbit-colors-color-palette-header)",
    "variable": "var(--orbit-colors-color-palette-header)"
  },
  "colors.colorPalette.input": {
    "value": "var(--orbit-colors-color-palette-input)",
    "variable": "var(--orbit-colors-color-palette-input)"
  }
}

export function token(path, fallback) {
  return tokens[path]?.value || fallback
}

function tokenVar(path, fallback) {
  return tokens[path]?.variable || fallback
}

token.var = tokenVar
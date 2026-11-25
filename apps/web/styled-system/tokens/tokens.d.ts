/* eslint-disable */
export type Token = "colors.orbit.gold" | "colors.orbit.ink" | "colors.orbit.red" | "colors.orbit.paper" | "colors.orbit.muted" | "colors.orbit.line" | "colors.orbit.surface" | "colors.orbit.green" | "colors.orbit.warn" | "colors.orbit.danger" | "colors.orbit.info" | "colors.orbit.background" | "colors.orbit.header" | "colors.orbit.input" | "fonts.display" | "fonts.body" | "breakpoints.sm" | "breakpoints.md" | "breakpoints.lg" | "breakpoints.xl" | "breakpoints.2xl" | "sizes.breakpoint-sm" | "sizes.breakpoint-md" | "sizes.breakpoint-lg" | "sizes.breakpoint-xl" | "sizes.breakpoint-2xl" | "colors.colorPalette.gold" | "colors.colorPalette.ink" | "colors.colorPalette.red" | "colors.colorPalette.paper" | "colors.colorPalette.muted" | "colors.colorPalette.line" | "colors.colorPalette.surface" | "colors.colorPalette.green" | "colors.colorPalette.warn" | "colors.colorPalette.danger" | "colors.colorPalette.info" | "colors.colorPalette.background" | "colors.colorPalette.header" | "colors.colorPalette.input"

export type ColorPalette = "orbit"

export type ColorToken = "orbit.gold" | "orbit.ink" | "orbit.red" | "orbit.paper" | "orbit.muted" | "orbit.line" | "orbit.surface" | "orbit.green" | "orbit.warn" | "orbit.danger" | "orbit.info" | "orbit.background" | "orbit.header" | "orbit.input" | "colorPalette.gold" | "colorPalette.ink" | "colorPalette.red" | "colorPalette.paper" | "colorPalette.muted" | "colorPalette.line" | "colorPalette.surface" | "colorPalette.green" | "colorPalette.warn" | "colorPalette.danger" | "colorPalette.info" | "colorPalette.background" | "colorPalette.header" | "colorPalette.input"

export type FontToken = "display" | "body"

export type BreakpointToken = "sm" | "md" | "lg" | "xl" | "2xl"

export type SizeToken = "breakpoint-sm" | "breakpoint-md" | "breakpoint-lg" | "breakpoint-xl" | "breakpoint-2xl"

export type Tokens = {
		colors: ColorToken
		fonts: FontToken
		breakpoints: BreakpointToken
		sizes: SizeToken
} & { [token: string]: never }

export type TokenCategory = "aspectRatios" | "zIndex" | "opacity" | "colors" | "fonts" | "fontSizes" | "fontWeights" | "lineHeights" | "letterSpacings" | "sizes" | "cursor" | "shadows" | "spacing" | "radii" | "borders" | "borderWidths" | "durations" | "easings" | "animations" | "blurs" | "gradients" | "breakpoints" | "assets"
/* eslint-disable */
export type Token = `colors.${ColorToken}` | `fonts.${FontToken}` | `breakpoints.${BreakpointToken}` | `sizes.${SizeToken}`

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
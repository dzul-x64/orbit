import { css, cva } from "../../styled-system/css";

export const pubRoot = css({
  minHeight: "screenH",
  display: "flex",
  flexDirection: "column",
  isolation: "isolate",
  color: "text.primary",
  colorScheme: "dark",
  backgroundColor: "bg.space",
  fontFamily: "body",
  fontSize: "1rem",
  lineHeight: "1.6",
  "& *, & *::before, & *::after": { boxSizing: "border-box" },
  "& h1, & h2, & h3, & p, & dl, & dd, & ol": { margin: "0" },
  "& h1, & h2, & h3": {
    fontFamily: "display",
    lineHeight: "1.12",
    fontWeight: "700",
  },
  "& a, & summary, & select": { WebkitTapHighlightColor: "transparent" },
  "& a": { color: "inherit", textDecoration: "none" },
  "& :is(a, button, summary, select, input):focus-visible": {
    outlineWidth: "accent",
    outlineStyle: "solid",
    outlineColor: "pub.chartGoldFocus",
    outlineOffset: "0.75",
  },
  "& :is(main, h1, nav)[tabindex='-1']:focus-visible": {
    outlineWidth: "accent",
    outlineStyle: "solid",
    outlineColor: "currentColor",
    outlineOffset: "-0.5",
  },
  "& main": {
    flex: "1",
    minWidth: "0",
  },
});

export const pubSkip = css({
  position: "fixed",
  zIndex: "skip",
  top: "2",
  left: "2",
  paddingBlock: "2.75",
  paddingInline: "3.5",
  backgroundColor: "orbit.gold",
  color: "pub.skipInk",
  transform: "translateY(-130%)",
  _focus: { transform: "none" },
});

export const pubSrOnly = css({
  position: "absolute",
  width: "px",
  height: "px",
  overflow: "hidden",
  clipPath: "inset(50%)",
  whiteSpace: "nowrap",
  margin: "0",
});

export const pubModeTrigger = css({
  position: "fixed",
  top: "pubSafeTop",
  right: "pubSafeRight",
  bottom: "auto",
  left: "auto",
  color: "orbit.gold",
  backgroundColor: "bg.surface",
  borderWidth: "hair",
  borderStyle: "solid",
  borderColor: "border.subtle",
  display: "grid",
  placeItems: "center",
  zIndex: "trigger",
  width: "tap",
  height: "tap",
  cursor: "pointer",
  transitionProperty: "color, border-color, background-color",
  transitionDuration: "control",
  transitionTimingFunction: "ease",
  _motionOff: { transitionProperty: "none" },
  _reducedMotion: { transitionProperty: "none" },
  _hover: { borderColor: "pub.chartGold" },
});

export const pubAudioTrigger = css({
  position: "fixed",
  top: "pubSafeTop",
  right: "pubAudioRight",
  bottom: "auto",
  left: "auto",
  color: "orbit.gold",
  backgroundColor: "bg.surface",
  borderWidth: "hair",
  borderStyle: "solid",
  borderColor: "border.subtle",
  display: "grid",
  placeItems: "center",
  zIndex: "trigger",
  width: "tap",
  height: "tap",
  cursor: "pointer",
  transitionProperty: "color, border-color, background-color",
  transitionDuration: "control",
  transitionTimingFunction: "ease",
  _motionOff: { transitionProperty: "none" },
  _reducedMotion: { transitionProperty: "none" },
  _hover: { borderColor: "pub.chartGold" },
  '&[aria-pressed="false"]': { color: "text.muted" },
  "&:active [data-audio-svg]": {
    transform: "scale(0.9)",
    _motionOff: { transform: "none" },
    _reducedMotion: { transform: "none" },
  },
});

export const pubOrbitSpin = css({
  display: "grid",
  placeItems: "center",
  transform: "rotate(var(--orbit-spin-deg, 0deg))",
  transitionProperty: "transform",
  transitionDuration: "spin",
  transitionTimingFunction: "spring",
  _motionOff: { transitionProperty: "none", animation: "none" },
  _reducedMotion: { transitionProperty: "none", animation: "none" },
});

export const pubAudioSvg = css({
  display: "block",
  transitionProperty: "transform",
  transitionDuration: "audioPop",
  transitionTimingFunction: "springHard",
  _motionOff: { transitionProperty: "none" },
  _reducedMotion: { transitionProperty: "none" },
});

export const pubModePanel = css({
  position: "fixed",
  top: "pubSafeTop",
  right: "pubSafeRight",
  bottom: "auto",
  left: "auto",
  color: "text.primary",
  backgroundColor: "bg.surface",
  borderWidth: "hair",
  borderStyle: "solid",
  borderColor: "border.subtle",
  margin: "0",
  marginTop: "pubPopoverTop",
  width: "pubPopoverW",
  maxHeight: "pubPopoverMaxH",
  overflow: "auto",
  padding: "4",
  fontSize: "0.86rem",
  transformOrigin: "top right",
  opacity: 0,
  transform: "translateY(-18px) scaleY(0.92)",
  transitionProperty: "transform, opacity, display, overlay",
  transitionDuration: "panelExit",
  transitionTimingFunction: "panelExit",
  transitionBehavior: "allow-discrete",
  _popoverOpen: {
    display: "grid",
    gap: "2.5",
    opacity: 1,
    transform: "translateY(0) scaleY(1)",
    animation: "pubPanelBounceIn 480ms cubic-bezier(0.22, 1, 0.36, 1)",
    _starting: {
      opacity: 0,
      transform: "translateY(-18px) scaleY(0.92)",
    },
    _motionOff: { transitionProperty: "none", animation: "none" },
    _reducedMotion: { transitionProperty: "none", animation: "none" },
  },
  _motionOff: { transitionProperty: "none", animation: "none" },
  _reducedMotion: { transitionProperty: "none", animation: "none" },
  "& strong": {
    fontFamily: "display",
    fontSize: "0.82rem",
    letterSpacing: "0.04em",
    color: "orbit.gold",
  },
});

export const pubModeNote = css({
  color: "text.muted",
  fontSize: "0.78rem",
  lineHeight: "1.35",
});

export const pubModeRetry = css({
  minHeight: "tap",
  paddingBlock: "2",
  paddingInline: "3",
  backgroundColor: "orbit.ink",
  color: "orbit.gold",
  borderWidth: "hair",
  borderStyle: "solid",
  borderColor: "orbit.gold",
  font: "inherit",
  fontWeight: "600",
  textAlign: "center",
  cursor: "pointer",
  _hover: { backgroundColor: "pub.retryHover" },
});

export const pubModeMotion = css({
  "& select": {
    width: "full",
    minHeight: "tap",
    paddingBlock: "2",
    paddingInline: "3",
    backgroundColor: "orbit.ink",
    color: "text.primary",
    borderWidth: "hair",
    borderStyle: "solid",
    borderColor: "border.subtle",
    font: "inherit",
  },
});

export const pubModeAudio = css({
  display: "grid",
  gap: "2.25",
  "& input[type='checkbox']": {
    width: "4",
    height: "4",
    accentColor: "pub.chartGold",
  },
});

export const pubModeCheckRow = css({
  display: "flex",
  alignItems: "center",
  gap: "2",
  cursor: "pointer",
  fontSize: "0.82rem",
  minHeight: "tap",
});

export const pubModeSlider = css({
  display: "grid",
  gap: "1.5",
  fontSize: "0.78rem",
  color: "text.muted",
  "& input[type='range']": {
    WebkitAppearance: "none",
    appearance: "none",
    width: "full",
    height: "tap",
    backgroundColor: "transparent",
    borderRadius: "full",
    backgroundImage: "linear-gradient(90deg, #e7c777 var(--vol, 45%), #3d342b var(--vol, 45%))",
    backgroundRepeat: "no-repeat",
    backgroundPosition: "center",
    backgroundSize: "100% 6px",
    outlineOffset: "1",
    cursor: "pointer",
    "&::-webkit-slider-thumb": {
      WebkitAppearance: "none",
      appearance: "none",
      width: "pubSliderThumb",
      height: "pubSliderThumb",
      borderRadius: "circle",
      backgroundColor: "pub.chartGold",
      borderWidth: "accent",
      borderStyle: "solid",
      borderColor: "orbit.ink",
      boxShadow: "0 0 0 1px #e7c777",
      transitionProperty: "transform, background-color",
      transitionDuration: "fast",
      transitionTimingFunction: "ease",
    },
    "&:hover::-webkit-slider-thumb": {
      backgroundColor: "pub.chartGoldFocus",
      transform: "scale(1.1)",
    },
    "&::-moz-range-thumb": {
      width: "pubSliderThumb",
      height: "pubSliderThumb",
      borderRadius: "circle",
      backgroundColor: "pub.chartGold",
      borderWidth: "accent",
      borderStyle: "solid",
      borderColor: "orbit.ink",
      boxShadow: "0 0 0 1px #e7c777",
    },
    "&::-moz-range-track": {
      height: "pubSliderH",
      borderRadius: "full",
      backgroundColor: "transparent",
    },
  },
});

export const pubModeSublabel = css({
  fontSize: "0.74rem",
  color: "text.muted",
  paddingTop: "1.25",
  borderTopWidth: "hair",
  borderTopStyle: "solid",
  borderTopColor: "border.subtle",
});

export const pubModeLayers = css({
  display: "grid",
  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
  rowGap: "1",
  columnGap: "2",
});

export const pubCompact = css({
  position: "fixed",
  top: "auto",
  bottom: "pubCompactBottom",
  left: "half",
  right: "auto",
  transform: "translateX(-50%)",
  zIndex: "compact",
  display: "flex",
  flexWrap: "wrap",
  justifyContent: "center",
  gap: "1",
  maxWidth: "pubCompactMaxW",
  padding: "1",
  backgroundColor: "pub.compactBg",
  borderWidth: "hair",
  borderStyle: "solid",
  borderColor: "pub.chartGoldSatBorder",
  backdropFilter: "auto",
  backdropBlur: "panel",
  "&[hidden]": { display: "none" },
  "& a": {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "1.5",
    minWidth: "tap",
    minHeight: "tap",
    paddingBlock: "1",
    paddingInline: "2.5",
    color: "text.primary",
    borderBottomWidth: "accent",
    borderBottomStyle: "solid",
    borderBottomColor: "transparent",
    textAlign: "center",
    fontSize: "0.82rem",
    fontWeight: "600",
    lineHeight: "1.15",
    "& span": {
      color: "pub.chartGoldHeader",
      fontFamily: "display",
      fontWeight: "600",
      fontSize: "0.68rem",
      lineHeight: "1",
    },
    "&:is(:hover, :focus-visible, [aria-current])": {
      backgroundColor: "pub.satHover",
      borderColor: "pub.chartGoldBright",
    },
  },
  _publicCompact: {
    right: "3",
    left: "3",
    bottom: "3",
    transform: "none",
    justifyContent: "flex-start",
    maxWidth: "none",
  },
});

export const pubGolden = css({
  position: "relative",
  isolation: "isolate",
  backgroundColor: "bg.golden",
  overflow: "clip",
  "&[hidden]": { display: "none" },
  _publicCompact: {
    "&[data-signature='/']": {},
  },
  '&:not([data-signature="/"])[data-travel] .pub-satellites, &:not([data-signature="/"])[data-travel] .pub-leaders': {
    opacity: "calc(clamp(0, (0.50 - var(--orbit-travel)) / 0.15, 1))",
  },
  '&[data-signature="/"][data-travel] .pub-atlas': {
    opacity: "calc(clamp(0, (0.50 - var(--orbit-travel)) / 0.15, 1))",
  },
  '&:not([data-signature="/"])[data-travel] .pub-atlas': {
    opacity: "calc(clamp(0, (var(--orbit-travel) - 0.50) / 0.15, 1))",
  },
  '&[data-signature="/"][data-travel] .pub-satellites, &[data-signature="/"][data-travel] .pub-leaders': {
    opacity: "calc(clamp(0, (var(--orbit-travel) - 0.50) / 0.15, 1))",
  },
  "&:not([data-travel]) .pub-atlas, &:not([data-travel]) .pub-satellites, &:not([data-travel]) .pub-leaders": {
    opacity: 1,
  },
  "&:not([data-travel]) .pub-atmosphere": { display: "none" },
  "&[data-travel] .pub-atmosphere": { pointerEvents: "auto" },
  '&[data-travel-dir="out"] .pub-atmosphere': { "--orbit-dir": "-1" },
  '&[data-travel-anchor="01"] .pub-atmosphere i:nth-child(1)': {
    backgroundColor: "pub.crimson",
    clipPath: "polygon(16% 0%, 34% 0%, 18% 100%, 0% 100%)",
    transform: "translateX(calc(var(--orbit-d) * var(--orbit-dir) * 240% + 12vw))",
  },
  '&[data-travel-anchor="01"] .pub-atmosphere i:nth-child(2)': {
    backgroundColor: "pub.veilDark",
    clipPath: "polygon(10% 0%, 100% 0%, 90% 100%, 0% 100%)",
    transform: "translateX(calc(var(--orbit-d) * var(--orbit-dir) * 230%))",
  },
  '&[data-travel-anchor="01"] .pub-atmosphere i:nth-child(3)': {
    backgroundImage: "linear-gradient(115deg, #dfb664 0%, #fbf1d8 50%, #b88636 100%)",
    clipPath: "polygon(74% 0%, 80% 0%, 64% 100%, 58% 100%)",
    transform: "translateX(calc(var(--orbit-d) * var(--orbit-dir) * 230%))",
  },
  '&[data-travel-anchor="02"] .pub-atmosphere i:nth-child(1)': {
    backgroundColor: "pub.veilDark",
    clipPath: "polygon(0% 0%, 60% 0%, 46% 100%, 0% 100%)",
    transform: "translateX(calc(var(--orbit-d) * var(--orbit-dir) * -175%))",
  },
  '&[data-travel-anchor="02"] .pub-atmosphere i:nth-child(2)': {
    backgroundImage: "linear-gradient(108deg, #972c21 0%, #972c21 6%, #0d0a08 6.2%, #0d0a08 100%)",
    clipPath: "polygon(54% 0%, 100% 0%, 100% 100%, 40% 100%)",
    transform: "translateX(calc(var(--orbit-d) * var(--orbit-dir) * 175%))",
  },
  '&[data-travel-anchor="02"] .pub-atmosphere i:nth-child(3)': {
    backgroundImage: "linear-gradient(180deg, #fbf1d8 0%, #dfb664 55%, #b88636 100%)",
    clipPath: "polygon(55.5% 0%, 58% 0%, 44% 100%, 41.5% 100%)",
    transform: "translateX(calc(var(--orbit-d) * var(--orbit-dir) * 210%))",
  },
  '&[data-travel-anchor="03"] .pub-atmosphere i': {
    top: "half",
    left: "half",
    height: "pubAtmoDiag",
    clipPath: "none",
  },
  '&[data-travel-anchor="03"] .pub-atmosphere i:nth-child(1)': {
    width: "pubAtmoBlade1",
    backgroundColor: "pub.crimson",
    transform: "translate(-50%, -50%) rotate(-45deg) translateX(calc(var(--orbit-d) * var(--orbit-dir) * -230vmax + 66vmax))",
  },
  '&[data-travel-anchor="03"] .pub-atmosphere i:nth-child(2)': {
    width: "pubAtmoBlade2",
    backgroundColor: "pub.veilDark",
    transform: "translate(-50%, -50%) rotate(-45deg) translateX(calc(var(--orbit-d) * var(--orbit-dir) * -240vmax))",
  },
  '&[data-travel-anchor="03"] .pub-atmosphere i:nth-child(3)': {
    width: "pubAtmoBlade3",
    backgroundImage: "linear-gradient(180deg, #dfb664 0%, #fbf1d8 50%, #b88636 100%)",
    transform: "translate(-50%, -50%) rotate(-45deg) translateX(calc(var(--orbit-d) * var(--orbit-dir) * -235vmax - 68vmax))",
  },
  '&[data-travel-anchor="04"] .pub-atmosphere i:nth-child(1)': {
    backgroundColor: "pub.crimson",
    clipPath: "polygon(0% 0%, 18% 0%, 36% 100%, 18% 100%)",
    transform: "translateX(calc(var(--orbit-d) * var(--orbit-dir) * -235% - 10vw))",
  },
  '&[data-travel-anchor="04"] .pub-atmosphere i:nth-child(2)': {
    backgroundColor: "pub.veilDark",
    clipPath: "polygon(0% 0%, 88% 0%, 100% 100%, 12% 100%)",
    transform: "translateX(calc(var(--orbit-d) * var(--orbit-dir) * -225%))",
  },
  '&[data-travel-anchor="04"] .pub-atmosphere i:nth-child(3)': {
    backgroundImage: "linear-gradient(65deg, #dfb664 0%, #fbf1d8 50%, #b88636 100%)",
    clipPath: "polygon(18% 0%, 24% 0%, 42% 100%, 36% 100%)",
    transform: "translateX(calc(var(--orbit-d) * var(--orbit-dir) * -225%))",
  },
});

export const pubField = css({
  touchAction: "pinch-zoom",
  position: "fixed",
  zIndex: "behind",
  inset: "0",
  width: "screenW",
  height: "screenH",
  overflow: "hidden",
  backgroundColor: "bg.golden",
  _visibleFalse: { visibility: "hidden" },
  "&[data-unpainted]::after": {
    content: '""',
    position: "absolute",
    left: "goldenMoonX",
    top: "goldenMoonY",
    width: "pubUnpaintedSize",
    aspectRatio: "1",
    transform: "translate(-50%, -50%)",
    borderRadius: "circle",
    backgroundImage: "radial-gradient(circle at 33% 30%, #dfb664, #b28239 49%, #563622 77%, #2b1b17)",
    _publicCompact: {
      left: "goldenMoonCompactX",
      width: "pubUnpaintedCompactSize",
    },
  },
  _publicCompact: {
    bottom: "auto",
    height: "pubFieldH",
  },
});

export const pubFieldPick = css({ cursor: "pointer" });

export const pubStars = css({
  position: "absolute",
  inset: "0",
  width: "full",
  height: "full",
  fill: "pub.starsFill",
  opacity: 0.52,
  pointerEvents: "none",
});

export const pubSpaceCanvas = css({
  position: "absolute",
  inset: "0",
  width: "full",
  height: "full",
  "&[hidden]": { display: "none" },
});

export const pubSkyCanvas = css({
  position: "absolute",
  inset: "0",
  width: "full",
  height: "full",
  pointerEvents: "none",
});

export const pubLanding = css({
  position: "relative",
  minHeight: "screenH",
  pointerEvents: "none",
  "& :is(a,h1)": { pointerEvents: "auto" },
});

export const pubLeaders = css({
  position: "absolute",
  inset: "0",
  width: "full",
  height: "full",
  overflow: "visible",
  pointerEvents: "none",
  fill: "transparent",
  stroke: "pub.chartGoldLine",
  strokeWidth: "svgThin",
  "& [data-locked]": {
    stroke: "pub.chartGoldFocus",
    strokeWidth: "svgBold",
  },
  _publicCompact: {
    height: "pubFieldH",
  },
});

export const pubPickRing = css({
  stroke: "pub.chartGoldFocus",
  strokeWidth: "svgPick",
  strokeDasharray: "2 4",
});

export const pubSatellites = css({
  position: "absolute",
  inset: "0",
  pointerEvents: "none",
  _publicCompact: {
    height: "pubFieldH",
    bottom: "auto",
  },
});

export const pubSatellite = css({
  position: "absolute",
  top: "0",
  right: "auto",
  bottom: "auto",
  left: "0",
  display: "grid",
  gridTemplateColumns: "24px auto",
  alignItems: "center",
  gap: "1.5",
  width: "maxContent",
  maxWidth: "pubSatMax",
  minWidth: "tap",
  minHeight: "pubSatMinH",
  paddingTop: "1.5",
  paddingRight: "2.25",
  paddingBottom: "1.5",
  paddingLeft: "1.5",
  backgroundColor: "pub.satBg",
  borderWidth: "hair",
  borderStyle: "solid",
  borderColor: "pub.chartGoldSatBorder",
  borderLeftWidth: "accent",
  borderLeftColor: "pub.chartGoldSatEdge",
  textAlign: "left",
  pointerEvents: "auto",
  transform: "translate(var(--orbit-label-x, 0px), var(--orbit-label-y, 0px))",
  "&:is(:hover,:focus-visible,[data-locked])": {
    backgroundColor: "pub.satHover",
    borderColor: "pub.chartGoldBright",
  },
  "& small": {
    display: "block",
    color: "pub.chartGoldSat",
    fontFamily: "display",
    fontWeight: "650",
    fontSize: "0.64rem",
    lineHeight: "1.25",
    letterSpacing: "0.095em",
    textTransform: "uppercase",
  },
  "& strong": {
    display: "block",
    fontSize: "0.82rem",
    fontWeight: "690",
    lineHeight: "1.22",
    overflowWrap: "anywhere",
  },
  _publicNarrow: {
    gridTemplateColumns: "19px auto",
    gap: "1",
    paddingBlock: "1.5",
    paddingLeft: "1",
    paddingRight: "1.5",
    maxWidth: "pubSatCompactMax",
  },
});

export const pubSatelliteSymbol = css({
  width: "pubSymbolSize",
  height: "pubSymbolSize",
  padding: "px",
  color: "pub.chartGold",
  "& svg": {
    display: "block",
    width: "full",
    height: "full",
    stroke: "currentColor",
    strokeWidth: "svgSymbol",
  },
  _publicNarrow: {
    width: "pubSymbolCompactSize",
    height: "pubSymbolCompactSize",
  },
});

export const pubAtmosphere = css({
  position: "fixed",
  inset: "0",
  width: "screenW",
  height: "screenH",
  zIndex: "veil",
  pointerEvents: "none",
  overflow: "hidden",
  "--orbit-d": "calc(0.5 - var(--orbit-travel, 0))",
  "--orbit-dir": "1",
  "& i": {
    position: "absolute",
    top: "pubAtmoTop",
    left: "pubAtmoLeft",
    width: "pubAtmoW",
    height: "pubAtmoH",
    willChange: "transform",
  },
  "& i:nth-child(1)": {
    backgroundColor: "pub.crimson",
    clipPath: "polygon(16% 0%, 34% 0%, 18% 100%, 0% 100%)",
    transform: "translateX(calc(var(--orbit-d) * var(--orbit-dir) * 240% + 12vw))",
  },
  "& i:nth-child(2)": {
    backgroundColor: "pub.veilDark",
    clipPath: "polygon(10% 0%, 100% 0%, 90% 100%, 0% 100%)",
    transform: "translateX(calc(var(--orbit-d) * var(--orbit-dir) * 230%))",
  },
  "& i:nth-child(3)": {
    backgroundImage: "linear-gradient(115deg, #dfb664 0%, #fbf1d8 50%, #b88636 100%)",
    clipPath: "polygon(74% 0%, 80% 0%, 64% 100%, 58% 100%)",
    transform: "translateX(calc(var(--orbit-d) * var(--orbit-dir) * 230%))",
  },
});

export const pubSyncLayer = css({
  position: "absolute",
  inset: "0",
  zIndex: "sync",
  pointerEvents: "none",
  isolation: "isolate",
});

export const pubSyncDot = css({
  position: "absolute",
  width: "var(--orbit-sync-size, 12px)",
  height: "var(--orbit-sync-size, 12px)",
  left: "var(--orbit-sync-x, 0px)",
  top: "var(--orbit-sync-y, 0px)",
  borderRadius: "circle",
  backgroundImage: "radial-gradient(circle, rgba(231, 199, 119, 0.45) 0%, rgba(231, 199, 119, 0.12) 68%, transparent 100%)",
  borderWidth: "dashed",
  borderStyle: "solid",
  borderColor: "pub.chartGold",
  boxShadow: "0 0 10px rgba(231, 199, 119, 0.35)",
  boxSizing: "border-box",
  pointerEvents: "none",
});

export const pubChoreoOverlay = css({
  position: "fixed",
  inset: "0",
  width: "screenW",
  height: "screenH",
  zIndex: "choreo",
  pointerEvents: "none",
  transitionProperty: "opacity",
  transitionDuration: "control",
  transitionTimingFunction: "out",
  _motionOff: { transitionProperty: "none" },
  _reducedMotion: { transitionProperty: "none" },
  '&[data-fading="true"]': { opacity: 0 },
});

/* ---- Destination Atlas & Signature Content ---- */

export const pubAtlas = css({
  position: "relative",
  paddingTop: "pubAtlasTop",
  paddingInline: "edge",
  paddingBottom: "pubAtlasBottom",
  color: "text.primary",
  minHeight: "pubAtlasMinH",
  "& h1": {
    position: "relative",
    fontFamily: "display",
    fontWeight: "750",
    fontSize: "clamp(2.45rem, 4.8vw, 5.6rem)",
    lineHeight: "0.98",
    letterSpacing: "-0.055em",
    marginTop: "em03",
    marginBottom: "em05",
    paddingBottom: "em02",
    "&::after": {
      content: '""',
      position: "absolute",
      left: "0",
      right: "0",
      bottom: "0",
      height: "0.75",
      backgroundColor: "pub.chartGold",
    },
    "& em": {
      color: "pub.chartGoldWarm",
      fontStyle: "normal",
    },
  },
  _publicCompact: {
    paddingTop: "pubAtlasCompactTop",
  },
});

export const pubAtlasTitle = css({
  width: "pubAtlasTitleW",
  _publicCompact: { width: "full" },
});

export const pubDossierIndex = css({
  display: "flex",
  alignItems: "center",
  gap: "2.75",
  textTransform: "uppercase",
  letterSpacing: "0.13em",
  fontFamily: "display",
  fontWeight: "700",
  fontSize: "0.8rem",
  lineHeight: "1.3",
  "& span": {
    display: "inline-block",
    color: "pub.indexText",
    backgroundColor: "pub.crimson",
    paddingTop: "1.25",
    paddingInline: "2.25",
    paddingBottom: "1",
  },
});

export const pubDossierLede = css({
  width: "full",
  maxWidth: "pubDossierMax",
});

export const pubAtlasNotes = css({
  width: "pubAtlasTitleW",
  '&[data-wide="true"]': { width: "pubAtlasWorkflowW" },
  _publicCompact: {
    width: "full",
    '&[data-wide="true"]': { width: "full" },
  },
  "& dl": {
    marginBlock: "8",
    "& > div": {
      marginBlock: "5",
      maxWidth: "pubAtlasDlMax",
      "&:nth-child(2)": {
        marginLeft: "pubDlIndent",
        "& dt": {
          display: "inline-block",
          paddingTop: "badgePadY",
          paddingRight: "badgePadXRight",
          paddingBottom: "badgePadY",
          paddingLeft: "badgePadXLeft",
          backgroundColor: "pub.paperBadge",
          color: "pub.paperInkBody",
          clipPath: "polygon(0 0,100% 0,94% 100%,0 100%)",
          "& span": { color: "pub.crimsonText" },
        },
      },
    },
  },
  "& dt": {
    fontFamily: "display",
    fontWeight: "700",
    fontSize: "1.25rem",
    lineHeight: "1.3",
    "& span": { color: "pub.chartGoldWarm", fontSize: "0.75em" },
  },
  "& dd": {
    marginTop: "em03",
    lineHeight: "1.5",
    color: "text.muted",
  },
});

export const pubRouteLinks = css({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  justifyContent: "space-between",
  gap: "3",
  marginTop: "6",
});

export const pubInline = css({
  display: "inline-flex",
  alignItems: "center",
  gap: "2",
  minHeight: "tap",
  minWidth: "tap",
  color: "pub.chartGold",
  fontWeight: "650",
  textDecoration: "underline",
  textUnderlineOffset: "4px",
  _hover: { color: "pub.chartGoldHover" },
});

export const pubCta = css({
  position: "relative",
  isolation: "isolate",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: "4",
  minWidth: "tap",
  minHeight: "tapTall",
  paddingBlock: "pubCtaPadY",
  paddingLeft: "pubCtaPadLeft",
  paddingRight: "pubCtaPadRight",
  color: "pub.skipInk",
  fontWeight: "750",
  lineHeight: "1.25",
  "&::before": {
    content: '""',
    position: "absolute",
    inset: "0",
    zIndex: "behind",
    backgroundColor: "pub.chartGold",
    clipPath: "polygon(0 0, 100% 0, 100% calc(100% - 11px), calc(100% - 11px) 100%, 0 100%)",
  },
  "&:hover::before": { backgroundColor: "pub.chartGoldHover" },
});

export const pubRoleMap = css({
  position: "relative",
  paddingBlock: "5",
});

export const pubRoleBranches = css({
  listStyle: "none",
  margin: "0",
  padding: "0",
  position: "relative",
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  gap: "5",
  _publicCompact: {
    gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
    gap: "1.75",
  },
  _publicDesktop: {
    gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
    gridTemplateRows: "repeat(2, auto)",
    rowGap: "6",
    columnGap: "8",
  },
});

export const pubRoleAnchor = css({
  position: "relative",
  _publicCompact: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: "1",
    paddingBlock: "1.5",
    paddingInline: "1",
    backgroundColor: "transparent",
    borderWidth: "hair",
    borderStyle: "solid",
    borderColor: "pub.calloutInfoBorder",
    borderRadius: "md",
  },
  "&:nth-child(2) [data-role-head]": {
    paddingTop: "badgePadY",
    paddingRight: "badgePadXRight",
    paddingBottom: "badgePadY",
    paddingLeft: "badgePadXLeftAlt",
    backgroundColor: "pub.paperBadge",
    color: "pub.paperInkBody",
    clipPath: "polygon(0 0, 100% 0, 94% 100%, 0 100%)",
    "& [data-index]": { color: "pub.crimsonText" },
    "& [data-role-name]": { color: "pub.paperInkBody" },
    _publicCompact: {
      backgroundColor: "transparent",
      padding: "0",
      clipPath: "none",
      color: "pub.paper",
      "& [data-index]": { color: "pub.chartGoldWarm" },
      "& [data-role-name]": { color: "pub.paper" },
    },
  },
});

export const pubRoleHead = css({
  display: "inline-flex",
  alignItems: "baseline",
  gap: "2.5",
  fontFamily: "display",
  fontWeight: "700",
  fontSize: "1.25rem",
  lineHeight: "1.28",
  marginBottom: "1.25",
  _publicCompact: {
    flexDirection: "column",
    alignItems: "center",
    gap: "0.5",
    marginBottom: "0",
    fontSize: "0.82rem",
  },
});

export const pubIndex = css({
  color: "pub.chartGoldWarm",
  fontSize: "0.76em",
  fontWeight: "750",
  letterSpacing: "0.04em",
});

export const pubRoleName = css({
  color: "pub.paper",
  fontWeight: "700",
  _publicCompact: {
    fontSize: "0.78rem",
    fontWeight: "700",
    lineHeight: "1.15",
    textAlign: "center",
    textDecoration: "none",
    color: "inherit",
    overflowWrap: "anywhere",
  },
});

export const pubCardAction = css({
  marginTop: "0",
  marginBottom: "1",
  color: "pub.paper",
  fontWeight: "650",
  fontSize: "0.96rem",
});

export const pubRoleBody = css({
  width: "auto",
  maxWidth: "full",
  backgroundColor: "transparent",
  "& p:not([data-card-action])": {
    margin: "0",
    color: "text.publicBody",
    lineHeight: "1.5",
  },
  _publicCompact: { display: "none" },
});

export const pubRoleDescriptions = css({
  display: "none",
  _publicCompact: {
    display: "block",
    marginTop: "3",
  },
});

export const pubRoleDescription = css({
  paddingBlock: "2.5",
  paddingInline: "0",
  backgroundColor: "transparent",
  borderWidth: "none",
  borderTopWidth: "hair",
  borderTopStyle: "solid",
  borderTopColor: "pub.calloutBorder",
  marginBottom: "2",
  "& h3": { fontSize: "1rem", marginBottom: "0.75" },
  "& p": { fontSize: "0.88rem", lineHeight: "1.45" },
  "& p + p": { marginTop: "1" },
});

export const pubSectionTitle = css({
  marginBottom: "4.5",
  fontSize: "clamp(1.45rem, 3.4vw, 2.4rem)",
});

export const pubLifecycle = css({
  listStyle: "none",
  marginTop: "5",
  marginBottom: "7",
  paddingBlock: "1",
  paddingLeft: "pubTimelineStart",
  position: "relative",
  borderInlineStartWidth: "accent",
  borderInlineStartStyle: "solid",
  borderInlineStartColor: "pub.chartGold",
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  gap: "5",
  _publicDesktop: {
    gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
    gridTemplateRows: "auto 28px auto",
    rowGap: "0",
    columnGap: "4.5",
    borderWidth: "none",
    padding: "0",
    marginBlock: "6",
  },
  "& > li[data-stage]": {
    position: "relative",
    display: "block",
    borderTopWidth: "none",
    paddingTop: "0",
    gap: "0",
    _publicDesktop: {
      gridRow: "1 / -1",
      display: "grid",
      gridTemplateRows: "subgrid",
    },
    "&:is(:hover, :focus-within, [data-active='true']) [data-stage-node]": {
      backgroundColor: "pub.chartGold",
      boxShadow: "0 0 0 4px rgba(231, 199, 119, 0.22)",
      _publicDesktop: {
        backgroundColor: "transparent",
        boxShadow: "none",
      },
    },
    "&:is(:hover, :focus-within, [data-active='true']) [data-stage-node]::after": {
      _publicDesktop: {
        backgroundColor: "pub.chartGold",
        transform: "scale(1.22)",
        boxShadow: "0 0 0 3px #13100e, 0 0 0 6px rgba(231, 199, 119, 0.25)",
      },
    },
    "&:is(:hover, :focus-within, [data-active='true']):not(:nth-child(2)) [data-stage-head] h3": {
      color: "pub.chartGoldBright",
    },
    "& [data-stage-card]:focus-visible": {
      outline: "1.5px solid rgba(255, 227, 154, 0.65)",
      outlineOffset: "1.5",
    },
    "&:nth-child(2) [data-stage-head]": {
      paddingTop: "stageBadgeY",
      paddingRight: "stageBadgeRight",
      paddingBottom: "stageBadgeY",
      paddingLeft: "stageBadgeLeft",
      backgroundColor: "pub.paperBadge",
      color: "pub.paperInkBody",
      clipPath: "polygon(0 0, 100% 0, 94% 100%, 0 100%)",
      "& [data-index]": { color: "pub.crimsonText" },
      "& h3": { color: "pub.paperInkBody" },
    },
    "&:first-child [data-stage-node]::before": {
      _publicDesktop: { left: "0" },
    },
    "&:last-child [data-stage-node]::before": {
      _publicDesktop: { right: "0" },
    },
    "&:nth-child(odd) [data-stage-card]": {
      _publicDesktop: {
        gridRow: "1",
        alignSelf: "end",
        position: "relative",
        paddingBottom: "pubStagePad",
        "&::before": {
          content: '""',
          position: "absolute",
          left: "half",
          bottom: "pubNodeOffset",
          width: "pubDotSmall",
          height: "pubDotSmall",
          borderRadius: "circle",
          backgroundColor: "pub.chartGold",
          transform: "translateX(-50%)",
        },
        "&::after": {
          content: '""',
          position: "absolute",
          left: "half",
          bottom: "0.5",
          height: "4",
          borderLeftWidth: "dashed",
          borderLeftStyle: "dashed",
          borderLeftColor: "pub.chartGold",
          transform: "translateX(-50%)",
        },
      },
    },
    "&:nth-child(even) [data-stage-card]": {
      _publicDesktop: {
        gridRow: "3",
        alignSelf: "start",
        position: "relative",
        paddingTop: "pubStagePad",
        "&::before": {
          content: '""',
          position: "absolute",
          left: "half",
          top: "pubNodeOffset",
          width: "pubDotSmall",
          height: "pubDotSmall",
          borderRadius: "circle",
          backgroundColor: "pub.chartGold",
          transform: "translateX(-50%)",
        },
        "&::after": {
          content: '""',
          position: "absolute",
          left: "half",
          top: "0.5",
          height: "4",
          borderLeftWidth: "dashed",
          borderLeftStyle: "dashed",
          borderLeftColor: "pub.chartGold",
          transform: "translateX(-50%)",
        },
      },
    },
  },
});

export const pubStageCard = css({
  appearance: "none",
  borderWidth: "none",
  padding: "0",
  margin: "0",
  font: "inherit",
  color: "inherit",
  textAlign: "left",
  cursor: "pointer",
  display: "block",
  width: "full",
  maxWidth: "full",
  backgroundColor: "transparent",
  "& p": {
    margin: "0",
    color: "text.publicBody",
    fontSize: "0.88rem",
    lineHeight: "1.46",
  },
});

export const pubStageHead = css({
  display: "inline-flex",
  alignItems: "baseline",
  gap: "2",
  marginBottom: "1.25",
  fontFamily: "display",
  fontWeight: "700",
  fontSize: "1.06rem",
  lineHeight: "1.25",
  "& h3": {
    margin: "0",
    fontSize: "inherit",
    color: "pub.paper",
    transitionProperty: "color",
    transitionDuration: "normal",
    transitionTimingFunction: "out",
    _motionOff: { transitionProperty: "none" },
    _reducedMotion: { transitionProperty: "none" },
  },
});

export const pubStageNode = css({
  position: "absolute",
  left: "pubTimelineNegStart",
  top: "pubStageTopCompact",
  width: "pubNodeSize",
  height: "pubNodeSize",
  transform: "translateX(-50%)",
  borderRadius: "circle",
  borderWidth: "node",
  borderStyle: "solid",
  borderColor: "pub.chartGold",
  backgroundColor: "bg.space",
  zIndex: "raised",
  transitionProperty: "background-color, box-shadow, transform",
  transitionDuration: "normal",
  transitionTimingFunction: "out",
  _motionOff: { transitionProperty: "none" },
  _reducedMotion: { transitionProperty: "none" },
  _publicDesktop: {
    position: "relative",
    gridRow: "2",
    left: "auto",
    top: "auto",
    transform: "none",
    width: "full",
    height: "full",
    borderWidth: "none",
    borderRadius: "none",
    backgroundColor: "transparent",
    display: "grid",
    placeItems: "center",
    "&::before": {
      content: '""',
      position: "absolute",
      left: "pubNodeOverlap",
      right: "pubNodeOverlap",
      top: "half",
      height: "0.5",
      marginTop: "-px",
      backgroundColor: "pub.chartGold",
      zIndex: "base",
    },
    "&::after": {
      content: '""',
      width: "pubNodeSize",
      height: "pubNodeSize",
      aspectRatio: "1",
      borderRadius: "circle",
      borderWidth: "node",
      borderStyle: "solid",
      borderColor: "pub.chartGold",
      backgroundColor: "bg.space",
      boxShadow: "0 0 0 3px #13100e",
      zIndex: "raised",
      transitionProperty: "background-color, box-shadow, transform",
      transitionDuration: "normal",
      transitionTimingFunction: "out",
      _motionOff: { transitionProperty: "none" },
      _reducedMotion: { transitionProperty: "none" },
    },
  },
});

export const pubCalloutGroup = css({
  display: "grid",
  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
  gap: "4",
  marginTop: "6",
  alignItems: "stretch",
  _publicCompact: {
    gridTemplateColumns: "minmax(0, 1fr)",
  },
});

export const pubCallout = cva({
  base: {
    margin: "0",
    paddingBlock: "4",
    paddingInline: "5",
    borderWidth: "hair",
    borderStyle: "solid",
    borderInlineStartWidth: "callout",
    borderInlineStartStyle: "solid",
    display: "grid",
    alignContent: "start",
    gap: "2.25",
    color: "text.publicBody",
    fontSize: "0.9rem",
    lineHeight: "1.48",
  },
  variants: {
    kind: {
      warning: {
        borderColor: "pub.calloutWarnBorder",
        borderInlineStartColor: "orbit.red",
        backgroundColor: "pub.calloutWarnBg",
      },
      info: {
        borderColor: "pub.calloutInfoBorder",
        borderInlineStartColor: "pub.chartGold",
        backgroundColor: "pub.calloutBg",
      },
    },
  },
  defaultVariants: { kind: "info" },
});

export const pubCalloutHead = cva({
  base: {
    display: "inline-flex",
    alignItems: "center",
    gap: "1.75",
    fontFamily: "display",
    fontWeight: "700",
    fontSize: "0.68rem",
    lineHeight: "1.3",
    letterSpacing: "0.14em",
    textTransform: "uppercase",
    margin: "0",
  },
  variants: {
    kind: {
      warning: { color: "pub.warningHead" },
      info: { color: "pub.chartGold" },
    },
  },
  defaultVariants: { kind: "info" },
});

export const pubCalloutNote = css({
  display: "flex",
  alignItems: "flex-start",
  gap: "2",
  color: "pub.paper",
  fontWeight: "550",
  "& svg": {
    flexShrink: "0",
    marginTop: "0.75",
    color: "pub.chartGold",
  },
});

export const pubCalloutSubnote = css({
  color: "text.muted",
  fontSize: "0.82rem",
});

export const pubCalloutSubhead = css({
  color: "pub.paper",
  fontWeight: "650",
  fontSize: "0.94rem",
});

export const pubChangeFlow = css({
  margin: "0",
  paddingLeft: "5",
  display: "grid",
  gap: "1.5",
  color: "text.publicBody",
  fontSize: "0.88rem",
  lineHeight: "1.46",
});

export const pubGateway = css({
  position: "relative",
  paddingBlock: "4",
});

export const pubGatewayPassage = css({
  position: "relative",
  borderWidth: "hair",
  borderStyle: "solid",
  borderColor: "pub.gatewayBorder",
  borderBlockStartWidth: "callout",
  borderBlockStartColor: "pub.chartGold",
  backgroundColor: "pub.gatewayBg",
  padding: "pubGatewayPad",
  maxWidth: "pubGatewayMax",
  marginInline: "0",
  overflow: "hidden",
});

export const pubGatewayChooser = css({
  position: "relative",
  isolation: "isolate",
  display: "inline-block",
});

export const pubGatewayShell = css({
  position: "relative",
  zIndex: "base",
});

export const pubNotFound = css({
  position: "relative",
  zIndex: "base",
  paddingTop: "pubAtlasTop",
  paddingInline: "edge",
  paddingBottom: "pubAtlasBottom",
  color: "text.primary",
  "& h1": {
    fontFamily: "display",
    fontSize: "clamp(1.8rem, 3.8vw, 3rem)",
    marginBottom: "3",
  },
  "& p": {
    color: "text.muted",
    maxWidth: "pubDossierMax",
    marginBottom: "5",
  },
});

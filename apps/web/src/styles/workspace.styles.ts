import { css, cva } from "../../styled-system/css";

export const wsShell = css({
  minHeight: "screenH",
  backgroundColor: "bg.workspace",
  color: "text.workspace",
  colorScheme: "dark",
  fontSize: "0.94rem",
  lineHeight: "1.53",
  "& *, & *::before, & *::after": { boxSizing: "border-box" },
  "& h1, & h2, & h3, & p, & ul, & ol, & dl, & dd": { margin: "0" },
  "& h1, & h2, & h3": {
    fontFamily: "display",
    lineHeight: "1.13",
    overflowWrap: "anywhere",
  },
  "& h2": { fontSize: "1.42rem" },
  "& h3": { fontSize: "1.13rem" },
  "& [tabindex='-1']:focus": { outline: "none" },
  "& :focus-visible": {
    outlineWidth: "accent",
    outlineStyle: "solid",
    outlineColor: "focus.ringWorkspace",
    outlineOffset: "0.75",
  },
  "& button, & select, & input, & textarea": {
    color: "inherit",
    font: "inherit",
  },
  "& button, & summary, & select": { cursor: "pointer" },
  "& button:disabled": { cursor: "not-allowed", opacity: 0.57 },
  "& select, & input:not([type='radio']), & textarea": {
    borderWidth: "hair",
    borderStyle: "solid",
    borderColor: "border.workspaceControl",
    borderRadius: "sm",
    backgroundColor: "ws.inputBg",
    minHeight: "tap",
    paddingBlock: "1.75",
    paddingInline: "2.5",
    maxWidth: "full",
  },
  "& label": {
    display: "grid",
    gap: "1",
    fontSize: "0.84rem",
    color: "text.workspaceMuted",
    alignContent: "start",
  },
  "& textarea": {
    minHeight: "wsTextareaMin",
    resize: "vertical",
  },
  "& fieldset": {
    minWidth: "0",
    margin: "0",
    borderWidth: "hair",
    borderStyle: "solid",
    borderColor: "border.workspace",
    padding: "3",
  },
});

export const wsSr = css({
  position: "absolute",
  width: "px",
  height: "px",
  overflow: "hidden",
  clipPath: "inset(50%)",
  whiteSpace: "nowrap",
});

export const wsSkip = css({
  position: "fixed",
  zIndex: "skip",
  top: "2",
  left: "2",
  transform: "translateY(-150%)",
  padding: "3",
  backgroundColor: "orbit.gold",
  color: "orbit.ink",
  _focus: { transform: "none" },
});

export const wsTopbar = css({
  height: "wsHeader",
  position: "sticky",
  top: "0",
  zIndex: "topbar",
  display: "flex",
  alignItems: "center",
  gap: "wsTopbarGap",
  paddingBlock: "0",
  paddingInline: "wsTopbarInline",
  borderBottomWidth: "hair",
  borderBottomStyle: "solid",
  borderBottomColor: "border.workspace",
  backgroundColor: "ws.topbar",
  _workspaceMobile: {
    height: "wsHeaderCompact",
  },
  _workspaceNarrow: {
    paddingInline: "2",
    gap: "1.5",
  },
});

export const wsBrand = css({
  fontFamily: "display",
  fontWeight: "800",
  fontSize: "1.4rem",
  display: "flex",
  alignItems: "center",
  gap: "2",
  color: "orbit.gold",
  whiteSpace: "nowrap",
  letterSpacing: "0.06em",
  "& svg": { width: "7.5", height: "7.5" },
  "& small": {
    color: "text.workspaceMuted",
    fontFamily: "body",
    fontWeight: "750",
    fontSize: "0.64rem",
    letterSpacing: "0.13em",
    _workspaceNarrow: { display: "none" },
  },
  _workspaceNarrow: {
    fontSize: "1.05rem",
    gap: "1.5",
    "& svg": { width: "5.5", height: "5.5" },
  },
});

export const wsTopContext = css({
  display: "flex",
  alignItems: "baseline",
  flexWrap: "wrap",
  gap: "2",
  color: "text.workspaceMuted",
  fontSize: "0.86rem",
  "& strong": { color: "text.workspace" },
  _workspaceMobile: { display: "none" },
});

export const wsTools = css({
  marginLeft: "auto",
  display: "flex",
  alignItems: "center",
  gap: "1.75",
  whiteSpace: "nowrap",
  _workspaceNarrow: { gap: "1" },
});

export const wsConnection = css({
  display: "inline-flex",
  alignItems: "center",
  gap: "1.75",
  color: "text.workspaceMuted",
  marginRight: "1",
  fontSize: "0.75rem",
  "& i": {
    backgroundColor: "status.ok",
    height: "1.5",
    width: "1.5",
    borderRadius: "circle",
  },
  _workspaceNarrow: {
    fontSize: "0.7rem",
    gap: "1",
    marginRight: "0.5",
  },
});

export const wsSquare = css({
  display: "inline-grid",
  flexGrow: "0",
  flexShrink: "0",
  flexBasis: "auto",
  placeItems: "center",
  backgroundColor: "ws.sidebar",
  borderWidth: "hair",
  borderStyle: "solid",
  borderColor: "ws.squareBorder",
  minWidth: "tap",
  minHeight: "tap",
  padding: "1",
  "&:hover:not(:disabled)": {
    color: "orbit.gold",
    backgroundColor: "ws.squareHover",
  },
});

export const wsNoticeTrigger = css({
  position: "relative",
  "& > span": {
    position: "absolute",
    top: "px",
    right: "0.5",
    backgroundColor: "orbit.gold",
    color: "ws.noticeBadgeInk",
    fontSize: "0.63rem",
    lineHeight: "1",
    padding: "0.75",
    borderRadius: "xs",
  },
});

export const wsSidebar = css({
  width: "wsRail",
  display: "flex",
  flexDirection: "column",
  position: "fixed",
  top: "wsHeader",
  bottom: "0",
  left: "0",
  backgroundColor: "ws.sidebar",
  borderRightWidth: "hair",
  borderRightStyle: "solid",
  borderRightColor: "border.workspace",
  paddingBlock: "6.5",
  paddingInline: "3",
  zIndex: "sidebar",
  gap: "6.25",
  _workspaceTablet: { width: "wsRailCompact" },
  _workspaceMobile: {
    display: "block",
    position: "fixed",
    top: "auto",
    right: "0",
    bottom: "0",
    left: "0",
    width: "full",
    paddingTop: "1",
    paddingInline: "1",
    paddingBottom: "wsNavBottomSafe",
    borderWidth: "hair",
    borderStyle: "solid",
    borderColor: "border.workspace",
  },
});

export const wsSidebarLabel = css({
  paddingBlock: "0",
  paddingInline: "3",
  display: "grid",
  gap: "1.25",
  "& strong": {
    fontFamily: "display",
    fontWeight: "750",
    fontSize: "1.25rem",
  },
  _workspaceMobile: { display: "none" },
});

export const wsSidebarFoot = css({
  paddingBlock: "0",
  paddingInline: "3",
  display: "grid",
  gap: "1.25",
  marginTop: "auto",
  color: "text.workspaceMuted",
  "& span": { fontSize: "0.68rem", letterSpacing: "0.12em" },
  "& strong": { color: "text.workspace", fontSize: "0.9rem" },
  _workspaceMobile: { display: "none" },
});

export const wsNav = css({
  display: "grid",
  gap: "1.25",
  "& a": {
    display: "flex",
    alignItems: "center",
    gap: "2.75",
    minHeight: "tapTall",
    paddingBlock: "2",
    paddingInline: "3",
    color: "text.workspaceMuted",
    textDecoration: "none",
    borderLeftWidth: "accent",
    borderLeftStyle: "solid",
    borderLeftColor: "transparent",
    _hover: {
      backgroundColor: "ws.navHover",
      color: "text.workspace",
    },
    _currentPage: {
      color: "text.workspace",
      borderColor: "orbit.gold",
      backgroundImage: "linear-gradient(110deg,#493920,#33281f)",
      fontWeight: "700",
      clipPath: "polygon(0 0,100% 0,100% 64%,94% 100%,0 100%)",
      _focusVisible: { outlineOffset: "-0.75" },
      _workspaceMobile: { clipPath: "none" },
    },
    _workspaceMobile: {
      flex: "1",
      justifyContent: "center",
      flexDirection: "column",
      gap: "px",
      textAlign: "center",
      fontSize: "0.7rem",
      borderWidth: "none",
      borderTopWidth: "accent",
      borderTopStyle: "solid",
      borderTopColor: "transparent",
      minWidth: "0",
      minHeight: "tapNavMobile",
      padding: "0.75",
      lineHeight: "1.2",
    },
  },
  "& svg": {
    _workspaceMobile: { width: "4.5", height: "4.5" },
  },
  _workspaceMobile: {
    display: "flex",
    gap: "0.75",
  },
});

export const wsMain = css({
  marginLeft: "wsRail",
  padding: "wsMainPad",
  maxWidth: "wsMainMax",
  minWidth: "0",
  display: "grid",
  alignContent: "start",
  gap: "wsMainGap",
  "& > *": { minWidth: "0" },
  _workspaceTablet: { marginLeft: "wsRailCompact" },
  _workspaceMobile: {
    marginLeft: "0",
    paddingBottom: "wsMainBottomSafe",
  },
  _workspaceNarrow: {
    paddingInline: "3",
  },
});

export const wsPageHead = css({
  display: "flex",
  justifyContent: "space-between",
  alignItems: "flex-end",
  gap: "4",
  flexWrap: "wrap",
  "& > div": { maxWidth: "wsProseMax" },
  "& h1": {
    fontSize: "clamp(2.15rem,5.5vw,4.4rem)",
    letterSpacing: "-0.035em",
    marginTop: "1.5",
    marginBottom: "2.5",
  },
});

export const wsEyebrow = css({
  color: "ws.eyebrow",
  fontWeight: "720",
  textTransform: "uppercase",
  letterSpacing: "0.15em",
  fontSize: "0.72rem",
});

export const wsMuted = css({ color: "text.workspaceMuted" });

export const wsGridNote = css({
  color: "text.workspaceMuted",
  fontSize: "0.79rem",
  paddingTop: "1.5",
});

export const wsCard = css({
  backgroundColor: "bg.workspaceSurface",
  borderWidth: "hair",
  borderStyle: "solid",
  borderColor: "border.workspace",
  padding: "wsCardPad",
  minWidth: "0",
  display: "grid",
  gap: "3",
  alignContent: "start",
});

export const wsHome = css({
  display: "grid",
  gap: "wsHomeGap",
  minWidth: "0",
  "& > *": { minWidth: "0" },
});

export const wsStripList = css({
  display: "flex",
  gap: "1.5",
  overflowX: "auto",
  listStyle: "none",
  padding: "0",
  marginTop: "2",
  scrollbar: "hidden",
  "& li": {
    borderBottomWidth: "accent",
    borderBottomStyle: "solid",
    borderBottomColor: "border.workspace",
    paddingBlock: "1.5",
    paddingInline: "2.5",
    color: "text.workspaceMuted",
    fontSize: "0.8rem",
    whiteSpace: "nowrap",
    _currentAny: {
      borderColor: "orbit.gold",
      color: "text.workspace",
      fontWeight: "700",
    },
  },
});

export const wsQueue = css({
  display: "grid",
  gap: "2.5",
  "& h2": {
    fontSize: "clamp(1.9rem, 6vw, 3.2rem)",
    letterSpacing: "-0.02em",
  },
});

export const wsDecisionCard = css({
  backgroundColor: "ws.decisionBg",
  borderWidth: "hair",
  borderStyle: "solid",
  borderColor: "ws.decisionBorder",
  color: "orbit.ink",
  padding: "wsCardPad",
  minWidth: "0",
  display: "grid",
  gap: "3",
  alignContent: "start",
  "& h2, & p": { color: "orbit.ink" },
});

export const wsDecisionMuted = css({
  color: "ws.decisionMuted",
});

export const wsNextTime = css({
  fontVariantNumeric: "tabular-nums",
  fontWeight: "700",
  color: "orbit.gold",
  fontSize: "1.15rem",
});

export const wsMetricsGrid = css({
  display: "grid",
  gap: "3",
  gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,175px),1fr))",
});

export const wsResourceGrid = css({
  display: "grid",
  gap: "3",
  gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,175px),1fr))",
  listStyle: "none",
  padding: "0",
  "& li": {
    borderWidth: "hair",
    borderStyle: "solid",
    borderColor: "border.workspace",
    padding: "3",
  },
});

export const wsButton = cva({
  base: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "2",
    justifySelf: "start",
    minHeight: "tap",
    paddingBlock: "1.75",
    paddingInline: "3.25",
    borderWidth: "hair",
    borderStyle: "solid",
    textDecoration: "none",
    fontWeight: "650",
  },
  variants: {
    tone: {
      neutral: {
        color: "text.workspace",
        backgroundColor: "ws.buttonBg",
        borderColor: "ws.buttonBorder",
        "&:hover:not(:disabled)": { backgroundColor: "ws.buttonHover" },
      },
      primary: {
        borderColor: "orbit.gold",
        backgroundColor: "orbit.gold",
        color: "ws.primaryInk",
        paddingRight: "4",
        clipPath: "polygon(0 0,100% 0,100% 68%,calc(100% - 12px) 100%,0 100%)",
        _focusVisible: { outlineOffset: "-1" },
        "&:hover:not(:disabled)": { backgroundColor: "ws.primaryHover" },
      },
      destructive: {
        color: "text.workspace",
        backgroundColor: "ws.destructiveBg",
        borderColor: "status.errorBorder",
        "&:hover:not(:disabled)": { backgroundColor: "ws.buttonHover" },
      },
    },
  },
  defaultVariants: { tone: "neutral" },
});

export const wsActions = css({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: "2",
});

export const wsList = css({
  display: "grid",
  padding: "0",
  listStyle: "none",
  gap: "1.5",
});

export const wsCourse = css({
  width: "full",
  minHeight: "tapCourse",
  display: "flex",
  alignItems: "center",
  gap: "2.75",
  textAlign: "left",
  paddingBlock: "2",
  paddingInline: "3",
  backgroundColor: "ws.courseBg",
  borderWidth: "hair",
  borderStyle: "solid",
  borderColor: "border.workspace",
  borderLeftWidth: "accent",
  borderLeftColor: "ws.courseEdge",
  _hover: { backgroundColor: "ws.courseHover" },
  "& strong, & small": { display: "block" },
  "& small": { color: "text.workspaceMuted" },
  "& svg": { flexShrink: "0" },
  _workspaceNarrow: {
    flexWrap: "wrap",
    rowGap: "1",
    columnGap: "2",
  },
});

export const wsCourseBody = css({
  flex: "1",
  minWidth: "0",
  overflowWrap: "anywhere",
});

export const wsCourseTime = css({
  color: "ws.courseTime",
  fontSize: "0.79rem",
  fontWeight: "700",
  fontVariantNumeric: "tabular-nums",
  _workspaceNarrow: { width: "full" },
});

export const wsEmpty = css({
  color: "text.workspaceMuted",
  padding: "3.75",
  borderWidth: "hair",
  borderStyle: "dashed",
  borderColor: "ws.emptyBorder",
});

export const wsBadge = cva({
  base: {
    display: "inline-block",
    maxWidth: "full",
    paddingBlock: "0.75",
    paddingInline: "1.75",
    borderWidth: "hair",
    borderStyle: "solid",
    backgroundColor: "ws.badgeBg",
    fontSize: "0.72rem",
    fontWeight: "650",
    overflowWrap: "anywhere",
  },
  variants: {
    tone: {
      muted: { color: "text.workspaceMuted", borderColor: "ws.emptyBorder" },
      ok: { color: "status.ok", borderColor: "status.okBorder" },
      warn: { color: "status.warn", borderColor: "status.warnBorder" },
      error: { color: "status.error", borderColor: "status.errorBorder" },
    },
  },
  defaultVariants: { tone: "muted" },
});

export const wsPanelDialog = cva({
  base: {
    position: "fixed",
    borderWidth: "hair",
    borderStyle: "solid",
    borderColor: "ws.dialogBorder",
    padding: "0",
    color: "text.workspace",
    backgroundColor: "ws.dialog",
    boxShadow: "-15px 0 70px #120d0ada",
    overflow: "auto",
    _backdrop: { backgroundColor: "ws.dialogBackdrop" },
  },
  variants: {
    kind: {
      drawer: {
        top: "0",
        right: "0",
        bottom: "0",
        left: "auto",
        margin: "0",
        height: "screenH",
        maxHeight: "screenH",
        width: "wsDialogMax",
        maxWidth: "full",
        _workspaceMobile: {
          top: "auto",
          right: "0",
          bottom: "0",
          left: "0",
          height: "auto",
          maxHeight: "wsDrawerMaxHMobile",
          width: "full",
        },
      },
      confirm: {
        inset: "0",
        margin: "auto",
        width: "wsConfirmMax",
        height: "fit",
        maxHeight: "wsConfirmMaxH",
      },
    },
  },
  defaultVariants: { kind: "drawer" },
});

export const wsDialogHead = css({
  position: "sticky",
  top: "0",
  zIndex: "base",
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  gap: "3",
  paddingBlock: "2.5",
  paddingInline: "4.5",
  borderBottomWidth: "hair",
  borderBottomStyle: "solid",
  borderBottomColor: "border.workspace",
  backgroundColor: "ws.dialog",
});

export const wsDialogBody = css({
  paddingBlock: "5",
  paddingInline: "wsBodyPadInline",
});

export const wsConfirmBody = css({
  paddingBlock: "5",
  paddingInline: "wsBodyPadInline",
  display: "grid",
  gap: "3",
});

export const wsWorkflow = css({
  display: "grid",
  gap: "3.25",
  alignContent: "start",
  justifyItems: "start",
  "& > :is(ol,ul,section,form,fieldset,dl,details)": { width: "full" },
});

export const wsConfirmForm = css({
  display: "grid",
  gap: "3.25",
  alignContent: "start",
  justifyItems: "start",
  width: "full",
  "& label": { width: "full" },
});

export const wsFacts = css({
  display: "grid",
  gap: "1.75",
  "& > div": {
    paddingBlock: "2",
    paddingInline: "0",
    display: "grid",
    gridTemplateColumns: "minmax(88px,.6fr) 1fr",
    borderBottomWidth: "hair",
    borderBottomStyle: "solid",
    borderBottomColor: "border.workspace",
  },
  "& dt": { fontWeight: "720", color: "ws.factTerm" },
});

export const wsComparison = css({
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,160px),1fr))",
  gap: "2",
  "& > div": {
    borderWidth: "hair",
    borderStyle: "solid",
    borderColor: "border.workspace",
    backgroundColor: "ws.squareHover",
    padding: "2.25",
  },
  "& dt": { fontWeight: "720", color: "ws.factTerm" },
});

export const wsSteps = css({
  listStyle: "none",
  padding: "0",
  display: "flex",
  gap: "1.25",
  flexWrap: "wrap",
  "& li": {
    borderBottomWidth: "accent",
    borderBottomStyle: "solid",
    borderBottomColor: "border.workspace",
    paddingBlock: "1",
    paddingInline: "1.5",
    color: "text.workspaceMuted",
    fontSize: "0.8rem",
    _currentAny: {
      borderColor: "orbit.gold",
      color: "text.workspace",
      fontWeight: "700",
    },
  },
});

export const wsChoice = css({
  display: "flex",
  alignItems: "center",
  cursor: "pointer",
  gap: "2.5",
  minHeight: "tapCourse",
  color: "text.workspace",
  "& span": { display: "grid" },
  "& input": { accentColor: "orbit.gold" },
  "& small": { color: "text.workspaceMuted" },
});

export const wsDetails = css({
  borderWidth: "hair",
  borderStyle: "solid",
  borderColor: "border.workspace",
  paddingTop: "0",
  paddingInline: "3",
  paddingBottom: "1",
  "& summary": {
    minHeight: "tap",
    paddingBlock: "2.25",
    paddingInline: "0",
    fontWeight: "700",
  },
  "& > :not(summary)": { marginBottom: "2" },
});

export const wsFeedback = cva({
  base: {
    width: "full",
    backgroundColor: "ws.feedbackBg",
    borderWidth: "hair",
    borderStyle: "solid",
    paddingBlock: "2.25",
    paddingInline: "3",
  },
  variants: {
    tone: {
      neutral: { borderColor: "ws.feedbackBorder" },
      ok: { color: "status.ok", borderColor: "status.okBorder" },
      error: { color: "status.error", borderColor: "orbit.red" },
    },
  },
  defaultVariants: { tone: "neutral" },
});

export const wsLive = css({
  "&:not(:empty)": {
    backgroundColor: "ws.feedbackBg",
    borderWidth: "hair",
    borderStyle: "solid",
    borderColor: "ws.feedbackBorder",
    paddingBlock: "2.25",
    paddingInline: "3",
  },
  "&:empty": {
    position: "absolute",
    width: "px",
    height: "px",
    overflow: "hidden",
    clipPath: "inset(50%)",
    whiteSpace: "nowrap",
  },
});

export const wsIssues = css({
  paddingLeft: "listIndent",
});

export const wsTimeline = css({
  paddingLeft: "listIndent",
});

export const wsNotice = css({
  paddingBlock: "2.25",
  paddingInline: "0",
  borderBottomWidth: "hair",
  borderBottomStyle: "solid",
  borderBottomColor: "border.workspace",
  "& p": { marginBlock: "1.25", marginInline: "0" },
});

export const wsCalendar = css({
  minWidth: "0",
  display: "grid",
  gap: "2.5",
});

export const wsCalendarToolbar = css({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  justifyContent: "space-between",
  gap: "2",
});

export const wsWeekCtl = css({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: "1.25",
});

export const wsWeekLabel = css({
  fontVariantNumeric: "tabular-nums",
  color: "text.workspaceMuted",
});

export const wsSegment = css({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: "1.25",
  padding: "0.5",
  backgroundColor: "ws.segmentBg",
  borderWidth: "hair",
  borderStyle: "solid",
  borderColor: "border.workspace",
  "& button": {
    backgroundColor: "ws.dayBg",
    borderWidth: "hair",
    borderStyle: "solid",
    borderColor: "transparent",
    minHeight: "tap",
    minWidth: "tap",
    paddingBlock: "1.5",
    paddingInline: "2.25",
    _pressed: {
      fontWeight: "720",
      color: "ws.primaryInk",
      backgroundColor: "orbit.gold",
    },
  },
});

export const wsCalendarFilters = css({
  width: "full",
  display: "grid",
  gap: "2",
  gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,130px),1fr))",
});

export const wsDays = css({
  display: "grid",
  gridTemplateColumns: "repeat(5,minmax(0,1fr))",
  gap: "0.75",
});

export const wsDay = css({
  display: "grid",
  minWidth: "0",
  alignContent: "center",
  justifyItems: "center",
  backgroundColor: "ws.dayBg",
  borderWidth: "hair",
  borderStyle: "solid",
  borderColor: "border.workspace",
  minHeight: "tap",
  paddingBlock: "1",
  paddingInline: "0",
  "& span": { fontSize: "0.67rem" },
  _pressed: {
    fontWeight: "720",
    color: "ws.primaryInk",
    backgroundColor: "orbit.gold",
  },
});

export const wsTimeScroll = css({
  overflowX: "auto",
  paddingBottom: "1.5",
});

export const wsTimeGrid = cva({
  base: {
    display: "grid",
    gridTemplateColumns: "50px minmax(0,1fr)",
    borderWidth: "hair",
    borderStyle: "solid",
    borderColor: "border.workspace",
    paddingBottom: "3",
    backgroundColor: "ws.timegridBg",
  },
  variants: {
    mode: {
      day: {},
      week: {
        gridTemplateColumns: "50px repeat(5,minmax(125px,1fr))",
        minWidth: "maxContent",
      },
    },
  },
  defaultVariants: { mode: "day" },
});

export const wsTimeHead = css({
  height: "tapTall",
  display: "flex",
  flexWrap: "wrap",
  alignContent: "center",
  alignItems: "center",
  gap: "1",
  paddingBlock: "0",
  paddingInline: "1.75",
  borderBottomWidth: "hair",
  borderBottomStyle: "solid",
  borderBottomColor: "border.workspace",
  backgroundColor: "ws.timeHeadBg",
  "& small": {
    color: "text.workspaceMuted",
    fontFamily: "body",
    fontSize: "0.73rem",
  },
  '&[data-today="true"]': {
    boxShadow: "inset 0 -2px 0 #c0a146",
  },
});

export const wsTimeDayHead = css({
  fontSize: "0.85rem",
});

export const wsTrack = css({
  position: "relative",
  height: "wsTrackHeight",
  borderLeftWidth: "hair",
  borderLeftStyle: "solid",
  borderLeftColor: "border.workspace",
  backgroundImage: "repeating-linear-gradient(to bottom,transparent 0 71px,#50443a 71px 72px)",
});

export const wsAxisTrack = css({
  position: "relative",
  height: "wsTrackHeight",
  borderLeftWidth: "hair",
  borderLeftStyle: "solid",
  borderLeftColor: "border.workspace",
  backgroundImage: "none",
});

export const wsHour = css({
  position: "absolute",
  top: "var(--orbit-hour-top)",
  paddingBlock: "0",
  paddingInline: "1.25",
  fontVariantNumeric: "tabular-nums",
  color: "text.workspaceMuted",
  fontFamily: "body",
  fontSize: "0.73rem",
});

export const wsBlackout = cva({
  base: {
    overflow: "hidden",
    position: "absolute",
    insetInline: "0",
    top: "var(--orbit-event-top)",
    height: "var(--orbit-event-height)",
    paddingBlock: "0.75",
    paddingInline: "1.25",
    fontSize: "0.73rem",
    pointerEvents: "none",
  },
  variants: {
    kind: {
      academic: {
        color: "ws.blackoutText",
        backgroundImage: "repeating-linear-gradient(135deg,#382c25 0 6px,#443229 6px 9px)",
      },
      room: {
        color: "ws.blackoutRoomText",
        backgroundImage: "repeating-linear-gradient(45deg,#452923 0 6px,#59322a 6px 9px)",
      },
    },
  },
  defaultVariants: { kind: "academic" },
});

export const wsGridEvent = css({
  position: "absolute",
  top: "var(--orbit-event-top)",
  height: "var(--orbit-event-height)",
  left: "var(--orbit-event-left)",
  width: "var(--orbit-event-width)",
  display: "block",
  overflow: "hidden",
  textAlign: "left",
  paddingBlock: "1",
  paddingInline: "1.75",
  backgroundColor: "ws.eventBg",
  color: "ws.eventText",
  borderWidth: "hair",
  borderStyle: "solid",
  borderColor: "ws.eventBorder",
  borderLeftWidth: "callout",
  borderLeftColor: "orbit.gold",
  lineHeight: "1.24",
  "&:is(:hover,:focus-visible)": {
    backgroundColor: "ws.eventHover",
    zIndex: "raised",
  },
  _changed: {
    backgroundColor: "ws.eventChangedBg",
    borderLeftColor: "ws.eventChangedEdge",
  },
  "& b, & small": {
    display: "block",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  "& b": { fontSize: "0.81rem" },
  "& small": { fontSize: "0.71rem" },
});

export const wsAgendaDay = css({
  display: "grid",
  gap: "1.75",
});

export const wsExplore = css({
  display: "grid",
  gap: "4",
  alignContent: "start",
  padding: "wsExplorePad",
  maxWidth: "wsExploreMax",
  marginInline: "auto",
});

export const wsExploreField = css({
  position: "relative",
  width: "full",
  aspectRatio: "1",
  height: "wsExploreFieldH",
  borderWidth: "hair",
  borderStyle: "solid",
  borderColor: "border.workspace",
  borderRadius: "xl",
  backgroundColor: "ws.segmentBg",
  _exploreCompact: {
    display: "grid",
    gap: "2",
    height: "auto",
    aspectRatio: "auto",
    padding: "3",
  },
});

export const wsExplorePlace = css({
  position: "absolute",
  left: "var(--orbit-explore-x)",
  top: "var(--orbit-explore-y)",
  transform: "translate(-50%,-50%)",
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  gap: "1.75",
  minWidth: "wsExplorePlaceMin",
  paddingBlock: "2.5",
  paddingInline: "3",
  borderWidth: "hair",
  borderStyle: "solid",
  borderColor: "ws.squareBorder",
  backgroundColor: "ws.courseBg",
  color: "text.workspace",
  textDecoration: "none",
  borderRadius: "lg",
  cursor: "pointer",
  _hover: {
    borderColor: "orbit.gold",
    backgroundColor: "ws.squareHover",
  },
  _exploreCompact: {
    position: "static",
    transform: "none",
    flexDirection: "row",
    minWidth: "0",
  },
});

export const wsExploreMarker = css({
  display: "inline-grid",
  placeItems: "center",
  width: "tap",
  height: "tap",
  borderRadius: "circle",
  borderWidth: "hair",
  borderStyle: "solid",
  borderColor: "border.workspace",
  backgroundColor: "ws.sidebar",
  "& svg": { width: "5.5", height: "5.5" },
});

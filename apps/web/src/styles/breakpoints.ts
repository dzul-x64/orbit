/**
 * Single source of truth for responsive media queries and Panda CSS conditions
 * (STY-06 / INV-14). Preserves original pixel/rem thresholds across contexts.
 */
export const MEDIA_QUERIES = {
  publicNarrow: "(max-width: 480px)",
  publicCompact: "(max-width: 790px)",
  publicDesktop: "(min-width: 791px)",
  publicTablet: "(max-width: 1100px) and (min-width: 791px)",
  publicWide: "(max-width: 1100px)",
  workspaceNarrow: "(max-width: 430px)",
  workspaceMobile: "(max-width: 700px)",
  workspaceTablet: "(max-width: 900px)",
  exploreCompact: "(max-width: 52rem)",
  reducedMotion: "(prefers-reduced-motion: reduce)",
} as const;

export const pandaConditions = {
  publicNarrow: `@media ${MEDIA_QUERIES.publicNarrow}`,
  publicCompact: `@media ${MEDIA_QUERIES.publicCompact}`,
  publicDesktop: `@media ${MEDIA_QUERIES.publicDesktop}`,
  publicTablet: `@media ${MEDIA_QUERIES.publicTablet}`,
  publicWide: `@media ${MEDIA_QUERIES.publicWide}`,
  workspaceNarrow: `@media ${MEDIA_QUERIES.workspaceNarrow}`,
  workspaceMobile: `@media ${MEDIA_QUERIES.workspaceMobile}`,
  workspaceTablet: `@media ${MEDIA_QUERIES.workspaceTablet}`,
  exploreCompact: `@media ${MEDIA_QUERIES.exploreCompact}`,
  reducedMotion: `@media ${MEDIA_QUERIES.reducedMotion}`,
  popoverOpen: "&:popover-open",
  starting: "@starting-style",
  motionOff: '[data-motion="off"] &',
  visibleFalse: '[data-visible="false"] &',
  golden: "[data-golden] &",
  goldenOrbit: '[data-golden="orbit"] &',
  traveling: "[data-travel] &",
  notTraveling: ":not([data-travel]) &",
  changed: '&[data-changed="true"]',
  pressed: '&[aria-pressed="true"]',
  currentPage: '&[aria-current="page"]',
  currentAny: "&[aria-current]",
} as const;

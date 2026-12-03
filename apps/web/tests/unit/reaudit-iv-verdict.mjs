// Pure, fail-closed completeness verdict logic for Reaudit IV.
// Tracked in Git so clean CI and local runs execute the exact same unit suite (QA-02).
export function verdict({
  errors = [],
  renderersOk,
  viewportsOk,
  journeysOk,
  samplesOk,
  artifactsComplete,
} = {}) {
  const reasons = [];
  if (errors.length) reasons.push(`errors:${errors.length}`);
  if (renderersOk !== true) reasons.push("renderers");
  if (viewportsOk !== true) reasons.push("viewports");
  if (journeysOk !== true) reasons.push("journeys");
  if (samplesOk !== true) reasons.push("samples");
  if (artifactsComplete !== true) reasons.push("artifacts");
  return {
    complete: reasons.length === 0,
    artifactsComplete: artifactsComplete === true,
    reasons,
  };
}

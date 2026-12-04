// Accept only the versioned, unit-aware prediction contract. Legacy responses
// have no evidence of feature units, and must not be labelled available.
function readModelPrediction(value) {
  if (!value || value.error || !["available", "unsupported_context"].includes(value.predictionStatus) || value.predictionSource !== "gaussian-naive-bayes") return null;
  if (!/^gnb-[a-f0-9]{16}$/.test(String(value.modelVersion)) || value.inputGlucoseUnit !== "mg/dL" || !["mg/dL", "mmol/L"].includes(value.modelGlucoseUnit)) return null;
  if (value.warnings !== undefined && (!Array.isArray(value.warnings) || value.warnings.some(item => typeof item !== "string" || item.length > 500))) return null;
  const common = { predictionStatus: value.predictionStatus, predictionSource: value.predictionSource, predictionModelVersion: value.modelVersion, predictionDatasetUnit: value.modelGlucoseUnit, predictionWarnings: value.warnings || [] };
  if (value.predictionStatus === "unsupported_context") return common.predictionWarnings.length ? common : null;
  if (!/^[01]$/.test(String(value.predictionClass)) || typeof value.prediction !== "string" || !value.prediction.trim() || value.prediction.length > 160) return null;
  return { ...common, prediction: value.prediction.trim(), predictionClass: String(value.predictionClass) };
}

module.exports = { readModelPrediction };

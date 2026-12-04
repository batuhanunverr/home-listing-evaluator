// Saved evaluations: one entry per listing, stored in this browser (chrome.storage.local).
// Key looks like "evaluation_1349884736", so listing numbers never collide with other settings.

const EVALUATION_KEY_PREFIX = "evaluation_";

function evaluationKey(listingId) {
  return EVALUATION_KEY_PREFIX + listingId;
}

async function loadSavedEvaluation(listingId) {
  const key = evaluationKey(listingId);
  const stored = await chrome.storage.local.get(key);
  return stored[key] ?? null;
}

async function saveEvaluation(listingId, entry) {
  await chrome.storage.local.set({ [evaluationKey(listingId)]: entry });
}

async function getSavedEvaluationKeys() {
  const everything = await chrome.storage.local.get(null);
  return Object.keys(everything).filter((key) => key.startsWith(EVALUATION_KEY_PREFIX));
}

async function countSavedEvaluations() {
  return (await getSavedEvaluationKeys()).length;
}

async function clearSavedEvaluations() {
  await chrome.storage.local.remove(await getSavedEvaluationKeys());
}

// Can this saved entry answer the current request without asking the AI again?
function canReuseEvaluation(entry, currentPrice, activeCriteria) {
  if (!entry) return false;
  if (entry.promptVersion !== PROMPT_VERSION) return false; // prompt changed, old scores are stale
  if (entry.price !== currentPrice) return false; // the seller changed the price
  const savedIds = new Set(entry.evaluation.scores.map((item) => item.id));
  return activeCriteria.every((criterion) => savedIds.has(criterion.id)); // every wanted criterion was scored
}

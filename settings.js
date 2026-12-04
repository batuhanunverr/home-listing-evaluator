// Stores the AI provider API key. It lives only in this browser's extension storage:
// it is never written to the code or to the Git repository.

const API_KEY_STORAGE_KEY = "geminiApiKey";
const MODEL_STORAGE_KEY = "geminiModel";
const DEFAULT_GEMINI_MODEL = "gemini-flash-lite-latest";

async function loadApiKey() {
  const stored = await chrome.storage.local.get(API_KEY_STORAGE_KEY);
  return stored[API_KEY_STORAGE_KEY] ?? "";
}

async function saveApiKey(apiKey) {
  await chrome.storage.local.set({ [API_KEY_STORAGE_KEY]: apiKey.trim() });
}

async function clearApiKey() {
  await chrome.storage.local.remove(API_KEY_STORAGE_KEY);
}

async function loadModel() {
  const stored = await chrome.storage.local.get(MODEL_STORAGE_KEY);
  return stored[MODEL_STORAGE_KEY] ?? DEFAULT_GEMINI_MODEL;
}

async function saveModel(model) {
  await chrome.storage.local.set({ [MODEL_STORAGE_KEY]: model });
}

// Stores the AI provider API key. It lives only in this browser's extension storage:
// it is never written to the code or to the Git repository.

const API_KEY_STORAGE_KEY = "geminiApiKey";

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

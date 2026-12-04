// The only file that knows how to talk to Gemini.
// If we switch to another AI provider later, only this file changes.

const GEMINI_TIMEOUT_MS = 30000;
const GEMINI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/";

// Sends one request to the Gemini API and returns the parsed JSON.
// Throws an Error with a readable message on any failure.
async function geminiRequest(path, apiKey, body) {
  let response;
  try {
    response = await fetch(GEMINI_BASE_URL + path, {
      method: body ? "POST" : "GET",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: body ? JSON.stringify(body) : undefined,
      // Without this, fetch can wait forever. Aborts the request after the timeout.
      signal: AbortSignal.timeout(GEMINI_TIMEOUT_MS),
    });
  } catch (error) {
    if (error.name === "TimeoutError") {
      throw new Error(`Gemini ${GEMINI_TIMEOUT_MS / 1000} saniyede cevap vermedi (zaman aşımı).`);
    }
    // fetch throws a TypeError when the request never reached the server (network, blocked, permission).
    throw new Error(`İstek gönderilemedi: ${error.message}`);
  }

  // Error responses are JSON too: { "error": { "message": "..." } }
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(data?.error?.message ?? `HTTP ${response.status}`);
  }
  return data;
}

// Sends one prompt to the given model and returns the answer text.
async function askGemini(apiKey, model, prompt) {
  const data = await geminiRequest(`models/${model}:generateContent`, apiKey, {
    contents: [{ parts: [{ text: prompt }] }],
  });

  const parts = data?.candidates?.[0]?.content?.parts ?? [];
  const text = parts.map((part) => part.text ?? "").join("").trim();
  if (!text) {
    throw new Error("Gemini boş bir cevap döndürdü.");
  }
  return text;
}

// Asks Gemini which models this API key can use for text generation.
// Returns model ids such as "gemini-2.5-flash" (without the "models/" prefix).
async function listGeminiModels(apiKey) {
  const data = await geminiRequest("models?pageSize=200", apiKey);
  return (data?.models ?? [])
    .filter((model) => model.supportedGenerationMethods?.includes("generateContent"))
    .map((model) => model.name.replace("models/", ""))
    .filter((id) => id.startsWith("gemini"))
    .sort();
}

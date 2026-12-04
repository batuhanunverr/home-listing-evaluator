// The only file that knows how to talk to Gemini.
// If we switch to another AI provider later, only this file changes.

// "-latest" is an alias that always points to the current Flash model,
// so we don't have to chase version numbers.
const GEMINI_MODEL = "gemini-flash-latest";
const GEMINI_TIMEOUT_MS = 30000;
const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

// Sends one prompt to Gemini and returns the answer text. Throws an Error with a readable message on failure.
async function askGemini(apiKey, prompt) {
  let response;
  try {
    response = await fetch(GEMINI_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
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

  const parts = data?.candidates?.[0]?.content?.parts ?? [];
  const text = parts.map((part) => part.text ?? "").join("").trim();
  if (!text) {
    throw new Error("Gemini boş bir cevap döndürdü.");
  }
  return text;
}

const evaluateButton = document.getElementById("evaluateButton");
const statusElement = document.getElementById("status");
const resultElement = document.getElementById("result");

evaluateButton.addEventListener("click", onEvaluateClick);
document.getElementById("settingsButton").addEventListener("click", () => chrome.runtime.openOptionsPage());

async function onEvaluateClick() {
  evaluateButton.disabled = true;
  resultElement.hidden = true;
  try {
    await evaluateCurrentListing();
  } catch (error) {
    showStatus("Hata: " + error.message, "error");
  } finally {
    evaluateButton.disabled = false;
  }
}

async function evaluateCurrentListing() {
  const apiKey = await loadApiKey();
  if (!apiKey) {
    showStatus("Önce ayarlardan (⚙️) Gemini API anahtarını kaydet.", "error");
    return;
  }

  const weights = await loadWeights();
  const activeCriteria = CRITERIA.filter((criterion) => weights[criterion.id] > 0);
  if (activeCriteria.length === 0) {
    showStatus("Tüm kriterlerin önemi 0. Ayarlardan (⚙️) en az birini aç.", "error");
    return;
  }

  showStatus("İlan okunuyor...", "");
  const response = await requestListing();
  if (!response || !response.ok) {
    showStatus("Bir Sahibinden ilan sayfası aç, sayfayı yenile ve tekrar dene.", "error");
    return;
  }

  showStatus("Yapay zekâ değerlendiriyor... (birkaç saniye sürebilir)", "");
  const model = await loadModel();
  const answer = await askGemini(apiKey, model, buildPrompt(response.listing, activeCriteria), { json: true });
  const evaluation = parseEvaluation(answer, activeCriteria);

  hideStatus();
  renderResult(response.listing, evaluation, weights);
}

// Asks the content script running in the active tab for the listing data.
async function requestListing() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  try {
    return await chrome.tabs.sendMessage(tab.id, { type: "EXTRACT_LISTING" });
  } catch {
    // No content script in this tab (not a listing page, or page not refreshed).
    return null;
  }
}

function showStatus(message, kind) {
  statusElement.textContent = message;
  statusElement.className = "status " + kind;
  statusElement.hidden = false;
}

function hideStatus() {
  statusElement.hidden = true;
}

// Small helper: createElement + class + text in one call.
// textContent (not innerHTML) keeps page-provided text from being parsed as HTML.
function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function renderResult(listing, evaluation, weights) {
  resultElement.replaceChildren(
    buildSummaryCard(listing),
    buildScoreCard(evaluation, weights),
    ...evaluation.scores.map((item) => buildCriterionCard(item, weights)),
    buildDataCard(listing)
  );
  resultElement.hidden = false;
}

// 7 and above is good, 4-6 is middling, below 4 is bad.
function scoreClass(score) {
  if (score >= 7) return "good";
  if (score >= 4) return "medium";
  return "bad";
}

const CONFIDENCE_LABELS = { low: "Düşük", medium: "Orta", high: "Yüksek" };

function buildScoreCard(evaluation, weights) {
  const overall = calculateOverallScore(evaluation.scores, weights);
  const card = element("div", "card score-card");

  const big = element("div", "overall " + scoreClass(overall));
  big.append(element("span", "overall-number", String(overall)), element("span", "overall-max", "/ 10"));

  card.append(
    big,
    element("p", "summary", evaluation.summary),
    element("p", "disclaimer", "Bu puanlar yapay zekâ tahminidir. Deprem dayanıklılığı ve fiyat için zemin etüdü, yapı denetim belgesi ve emlak uzmanı görüşü gerekir.")
  );
  return card;
}

function buildCriterionCard(item, weights) {
  const card = element("div", "card");

  const header = element("div", "criterion-header");
  header.append(
    element("h3", "criterion-name", item.label),
    element("span", "badge " + scoreClass(item.score), String(item.score))
  );

  const bar = element("div", "bar");
  const fill = element("div", "bar-fill " + scoreClass(item.score));
  fill.style.width = item.score * 10 + "%";
  bar.append(fill);

  const meta = element("div", "chips");
  meta.append(
    element("span", "chip", "Önem: " + weights[item.id] + "/10"),
    element("span", "chip", "Güven: " + CONFIDENCE_LABELS[item.confidence])
  );

  card.append(header, bar, element("p", "reason", item.reason), meta);
  return card;
}

function buildSummaryCard(listing) {
  const card = element("div", "card");
  card.append(
    element("p", "listing-title", listing.title),
    element("p", "price", listing.price ?? "Fiyat bulunamadı"),
    element("p", "location", listing.location.join(" / "))
  );

  const chips = element("div", "chips");
  for (const key of ["m² (Net)", "Oda Sayısı", "Bina Yaşı", "Bulunduğu Kat"]) {
    const value = listing.info[key];
    if (!value) continue;
    const chip = element("span", "chip");
    chip.append(element("b", "", value), " · " + key);
    chips.append(chip);
  }
  card.append(chips);
  return card;
}

// Shows how much data we collected, so we can see if something is missing.
function buildDataCard(listing) {
  const card = element("details", "card data-details");
  card.append(element("summary", "card-title", "Toplanan veriler"));

  const rows = [
    ["İlan bilgileri", Object.keys(listing.info).length],
    ["Özellik grupları", Object.keys(listing.features).length],
    ["Yakın çevre kategorileri", Object.keys(listing.nearby).length],
    ["Demografik bilgiler", Object.keys(listing.demographics).length],
    ["Koordinat", listing.coordinates ? "Bulundu" : 0],
  ];
  for (const [label, value] of rows) {
    const row = element("div", "row");
    const valueNode = element("span", value === 0 ? "missing" : "", value === 0 ? "Eksik" : String(value));
    row.append(element("span", "", label), valueNode);
    card.append(row);
  }
  return card;
}

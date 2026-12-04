const evaluateButton = document.getElementById("evaluateButton");
const statusElement = document.getElementById("status");
const resultElement = document.getElementById("result");

evaluateButton.addEventListener("click", () => runEvaluation({ force: false }));
document.getElementById("settingsButton").addEventListener("click", () => chrome.runtime.openOptionsPage());

// force: true skips the saved result and asks the AI again.
async function runEvaluation({ force }) {
  evaluateButton.disabled = true;
  resultElement.hidden = true;
  try {
    await evaluateCurrentListing(force);
  } catch (error) {
    showStatus("Hata: " + error.message, "error");
  } finally {
    evaluateButton.disabled = false;
  }
}

async function evaluateCurrentListing(force) {
  const weights = await loadWeights();
  const activeCriteria = CRITERIA.filter((criterion) => weights[criterion.id] > 0);
  if (activeCriteria.length === 0) {
    showStatus("Tüm kriterlerin önemi 0. Ayarlardan (⚙️) en az birini aç.", "error");
    return;
  }

  // Step 1: a cheap question to the page. Which listing is this, and what is its price now?
  showStatus("İlan okunuyor...", "");
  const key = await askPage("GET_LISTING_KEY");
  if (!key || !key.ok) {
    showStatus("Bir Sahibinden ilan sayfası aç, sayfayı yenile ve tekrar dene.", "error");
    return;
  }

  // Step 2: did we already evaluate this exact listing? Then no AI call is needed.
  if (!force && key.id) {
    const saved = await loadSavedEvaluation(key.id);
    if (canReuseEvaluation(saved, key.price, activeCriteria)) {
      hideStatus();
      renderResult(saved.listing, visibleEvaluation(saved.evaluation, weights), weights, saved);
      return;
    }
  }

  // Step 3: no usable saved result, do the full evaluation.
  const apiKey = await loadApiKey();
  if (!apiKey) {
    showStatus("Önce ayarlardan (⚙️) Gemini API anahtarını kaydet.", "error");
    return;
  }

  showStatus("İlan detayları okunuyor...", "");
  const response = await askPage("EXTRACT_LISTING");
  if (!response || !response.ok) {
    showStatus("İlan okunamadı. Sayfayı yenile ve tekrar dene.", "error");
    return;
  }

  showStatus("Zemin verisi sorgulanıyor...", "");
  response.listing.ground = await fetchGroundEstimate(response.listing.coordinates);

  showStatus("Yapay zekâ değerlendiriyor... (birkaç saniye sürebilir)", "");
  const model = await loadModel();
  const answer = await askGemini(apiKey, model, buildPrompt(response.listing, activeCriteria), { json: true });
  const evaluation = parseEvaluation(answer, activeCriteria);

  if (response.listing.id) {
    await saveEvaluation(response.listing.id, {
      evaluation,
      listing: response.listing,
      price: response.listing.price,
      model,
      evaluatedAt: Date.now(),
      promptVersion: PROMPT_VERSION,
    });
  }

  hideStatus();
  renderResult(response.listing, evaluation, weights, null);
}

// A saved evaluation may contain criteria the user has since switched off (weight 0). Hide those.
function visibleEvaluation(evaluation, weights) {
  return { ...evaluation, scores: evaluation.scores.filter((item) => weights[item.id] > 0) };
}

// Sends a message to the content script running in the active tab.
async function askPage(type) {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  try {
    return await chrome.tabs.sendMessage(tab.id, { type });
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

function renderResult(listing, evaluation, weights, saved) {
  resultElement.replaceChildren(
    ...(saved ? [buildSavedBanner(saved)] : []),
    buildSummaryCard(listing),
    buildScoreCard(evaluation, weights),
    ...evaluation.scores.map((item) => buildCriterionCard(item, weights, listing)),
    ...(hasEarthquakeCriteria(evaluation) ? [buildGroundCard(listing)] : []),
    buildDataCard(listing)
  );
  resultElement.hidden = false;
}

function hasEarthquakeCriteria(evaluation) {
  return evaluation.scores.some((item) => item.id === "earthquakeRisk" || item.id === "buildingCodeCompliance");
}

// We cannot get reliable ground data (Vs30, soil class) for a single building automatically,
// and we do not let the AI guess it. So we point the user to the real sources instead.
function buildGroundCard(listing) {
  const card = element("div", "card");
  card.append(
    element("h2", "card-title", "Zemin bilgisi"),
    element("p", "reason", listing.ground
      ? `Tahmini Vs30 ≈ ${listing.ground.vs30} m/s, yani TBDY 2018'e göre kabaca ${listing.ground.soilClass} sınıfı. Bu, USGS'in topografik eğimden türettiği, yaklaşık 1 km çözünürlüklü bir tahmindir. Ölçüm değildir ve tek bir binanın zeminini göstermez.`
      : "Bu konum için zemin (Vs30) tahmini alınamadı ve yapay zekâya zemin tahmini yaptırmıyoruz. Aşağıdaki kaynaklara bakabilirsin.")
  );

  const links = element("ul", "link-list");
  const addLink = (text, href) => {
    const link = element("a", "", text);
    link.href = href;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    const item = element("li");
    item.append(link);
    links.append(item);
  };

  if (listing.coordinates) {
    const { lat, lon } = listing.coordinates;
    const coordinateText = `${lat.toFixed(5)}, ${lon.toFixed(5)}`;
    const row = element("div", "row");
    const copyButton = element("button", "link-button", "Kopyala");
    copyButton.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(coordinateText);
        copyButton.textContent = "Kopyalandı ✓";
      } catch {
        copyButton.textContent = "Kopyalanamadı";
      }
    });
    row.append(element("span", "", "Koordinat: " + coordinateText), copyButton);
    card.append(row);
    addLink("Konumu Google Haritalar'da aç", `https://www.google.com/maps?q=${lat},${lon}`);
  }
  addLink("AFAD Deprem Tehlike Haritası (koordinatı girerek sorgula)", "https://tdth.afad.gov.tr");
  addLink("USGS Vs30 haritası (tahmini, ~1 km çözünürlük)", "https://earthquake.usgs.gov/data/vs30");
  card.append(links);

  card.append(
    element("p", "disclaimer", "Asıl güvenilir bilgi bu parselin zemin etüdü raporu ve yapı denetim belgesidir. Satıcıdan ya da belediyeden isteyebilirsin. Haritalar bölgesel göstergedir, tek bir binanın zeminini kesin söylemez.")
  );
  return card;
}

// Tells the user this result came from storage, and lets them ask the AI again.
function buildSavedBanner(saved) {
  const when = new Date(saved.evaluatedAt).toLocaleString("tr-TR", { dateStyle: "medium", timeStyle: "short" });
  const banner = element("div", "saved-banner");
  const text = element("span", "", `Kayıtlı sonuç · ${when}`);
  const refresh = element("button", "link-button", "Yeniden değerlendir");
  refresh.addEventListener("click", () => runEvaluation({ force: true }));
  banner.append(text, refresh);
  return banner;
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

function buildCriterionCard(item, weights, listing) {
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
  // The ground estimate is shown inside the earthquake risk card, where it matters.
  if (item.id === "earthquakeRisk" && listing.ground) {
    meta.append(element("span", "chip chip-ground", `Zemin: ${listing.ground.soilClass} civarı (Vs30 ≈ ${listing.ground.vs30} m/s)`));
  }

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

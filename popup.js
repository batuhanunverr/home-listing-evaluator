const evaluateButton = document.getElementById("evaluateButton");
const statusElement = document.getElementById("status");
const resultElement = document.getElementById("result");

evaluateButton.addEventListener("click", onEvaluateClick);
document.getElementById("settingsButton").addEventListener("click", () => chrome.runtime.openOptionsPage());

async function onEvaluateClick() {
  evaluateButton.disabled = true;
  resultElement.hidden = true;
  showStatus("Reading the listing...", "");

  const response = await requestListing();

  evaluateButton.disabled = false;
  if (!response || !response.ok) {
    showStatus("Open a Sahibinden listing page, refresh it, then try again.", "error");
    return;
  }

  hideStatus();
  renderListing(response.listing);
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

function renderListing(listing) {
  resultElement.replaceChildren(buildSummaryCard(listing), buildDataCard(listing));
  resultElement.hidden = false;
}

function buildSummaryCard(listing) {
  const card = element("div", "card");
  card.append(
    element("p", "listing-title", listing.title),
    element("p", "price", listing.price ?? "Price not found"),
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
  const card = element("div", "card");
  card.append(element("h2", "card-title", "Collected data"));

  const rows = [
    ["Info items", Object.keys(listing.info).length],
    ["Feature groups", Object.keys(listing.features).length],
    ["Nearby categories", Object.keys(listing.nearby).length],
    ["Demographic items", Object.keys(listing.demographics).length],
    ["Coordinates", listing.coordinates ? "Found" : 0],
  ];
  for (const [label, value] of rows) {
    const row = element("div", "row");
    const valueNode = element("span", value === 0 ? "missing" : "", value === 0 ? "Missing" : String(value));
    row.append(element("span", "", label), valueNode);
    card.append(row);
  }
  return card;
}

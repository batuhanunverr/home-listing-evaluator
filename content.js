// Runs inside the Sahibinden listing page, not inside the popup.

// Collapses line breaks and repeated spaces into single spaces.
function cleanText(text) {
  return text.replace(/\s+/g, " ").trim();
}

// Returns the cleaned text of the first element matching the selector, or null.
function getText(selector) {
  const element = document.querySelector(selector);
  return element ? cleanText(element.textContent) : null;
}

// Same as getText, but searches inside a given element instead of the whole page.
function getTextIn(parent, selector) {
  const element = parent.querySelector(selector);
  return element ? cleanText(element.textContent) : null;
}

// "İstanbul / Sancaktepe / Abdurrahmangazi Mah." -> ["İstanbul", "Sancaktepe", "Abdurrahmangazi Mah."]
function getLocationParts() {
  const links = document.querySelectorAll(".classifiedLocation a");
  return Array.from(links).map((link) => cleanText(link.textContent));
}

// Reads the <dt>/<dd> pairs (m², room count, building age...) into one object.
function getInfoItems() {
  const info = {};
  document.querySelectorAll(".classifiedInfoList .classifiedInfoItem").forEach((item) => {
    const key = item.querySelector("dt")?.textContent;
    const value = item.querySelector("dd")?.textContent;
    if (key && value) {
      info[cleanText(key)] = cleanText(value);
    }
  });
  return info;
}

// Reads only the ticked features, grouped by heading:
// { "Cephe": ["Doğu", "Güney"], "Ulaşım": ["Metro", "TEM", ...], ... }
function getSelectedFeatures() {
  const features = {};
  document.querySelectorAll("#classifiedProperties h3").forEach((heading) => {
    const list = heading.nextElementSibling;
    if (!list) return;
    const selected = Array.from(list.querySelectorAll("li.selected")).map((li) =>
      cleanText(li.textContent)
    );
    if (selected.length > 0) {
      features[cleanText(heading.textContent)] = selected;
    }
  });
  return features;
}

// Reads the "nearby environment" cards: { "Raylı Sistem": [{ name, distance }, ...], ... }
function getNearbyPlaces() {
  const nearby = {};
  document.querySelectorAll(".map-nearby__card").forEach((card) => {
    const category = getTextIn(card, ".map-nearby__card-title");
    const places = Array.from(card.querySelectorAll(".map-nearby__item")).map((item) => ({
      name: getTextIn(item, ".map-nearby__name"),
      distance: item.querySelector("sui-badge")?.getAttribute("text") ?? null,
    }));
    if (category) nearby[category] = places;
  });
  return nearby;
}

// Reads the neighbourhood demographics cards: { "Ortalama Yaş": "31 yaş", ... }
function getDemographics() {
  const demographics = {};
  document.querySelectorAll(".map-demog__card").forEach((card) => {
    const title = getTextIn(card, ".map-demog__card-title");
    const value = getTextIn(card, ".map-demog__value");
    if (title && value) demographics[title] = value;
  });
  return demographics;
}

// The map element carries the coordinates as data-lat / data-lon attributes.
function getCoordinates() {
  const map = document.querySelector("#gmap");
  if (!map) return null;
  const lat = Number(map.dataset.lat);
  const lon = Number(map.dataset.lon);
  return Number.isFinite(lat) && Number.isFinite(lon) ? { lat, lon } : null;
}

// Resolves true as soon as an element matching the selector exists in the page,
// or false if it still does not exist after timeoutMs.
function waitForElement(selector, timeoutMs) {
  return new Promise((resolve) => {
    if (document.querySelector(selector)) {
      resolve(true);
      return;
    }
    const observer = new MutationObserver(() => {
      if (document.querySelector(selector)) {
        observer.disconnect();
        clearTimeout(timer);
        resolve(true);
      }
    });
    const timer = setTimeout(() => {
      observer.disconnect();
      resolve(false);
    }, timeoutMs);
    observer.observe(document.body, { childList: true, subtree: true });
  });
}

// Nearby places and demographics are only loaded when the user opens the
// "Konumu ve Bölge Bilgisi" tab, so we open it for them and wait for the cards.
async function loadLocationData() {
  const locationTabLink = document.querySelector("#harita a");
  if (!locationTabLink) return;

  const previousTabLink = document.querySelector(".classifiedDetailTabs li.active a");
  locationTabLink.click();

  await waitForElement(".map-nearby__card", 5000);
  await waitForElement(".map-demog__card", 5000);

  // Put the user back on the tab they were looking at.
  if (previousTabLink && previousTabLink !== locationTabLink) {
    previousTabLink.click();
  }
}

// The listing number identifies a listing. The page has it in #classifiedId;
// as a fallback we read it from the address (".../ilan/some-title-1349884736/detay").
function getListingId() {
  const fromPage = document.querySelector("#classifiedId")?.dataset.classifiedid;
  if (fromPage) return fromPage;
  const fromUrl = location.pathname.match(/-(\d{6,})(?:\/|$)/);
  return fromUrl ? fromUrl[1] : null;
}

async function extractListing() {
  await loadLocationData();
  return {
    id: getListingId(),
    title: document.title,
    price: getText(".classifiedPriceValue"),
    location: getLocationParts(),
    info: getInfoItems(),
    description: getText("#classifiedDescription"),
    features: getSelectedFeatures(),
    nearby: getNearbyPlaces(),
    demographics: getDemographics(),
    coordinates: getCoordinates(),
  };
}

// The popup asks for the data when the user clicks the button.
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  // Cheap question: no tab clicking, answers immediately. Lets the popup check its saved results first.
  if (message.type === "GET_LISTING_KEY") {
    sendResponse({ ok: true, id: getListingId(), price: getText(".classifiedPriceValue") });
    return;
  }

  if (message.type === "EXTRACT_LISTING") {
    extractListing().then((listing) => sendResponse({ ok: true, listing }));
    return true; // tells Chrome we will call sendResponse later (asynchronously)
  }
});

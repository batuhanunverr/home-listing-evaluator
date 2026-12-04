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

function extractListing() {
  return {
    title: document.title,
    price: getText(".classifiedPriceValue"),
    location: getLocationParts(),
    info: getInfoItems(),
    description: getText("#classifiedDescription"),
  };
}

console.log("[Home Listing Evaluator] extracted listing:", extractListing());

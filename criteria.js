// Shared by the options page now, and by the AI scoring step later.

const STORAGE_KEY = "criteriaWeights";

// weight: 0 = ignore this criterion, 10 = extremely important to me.
const CRITERIA = [
  { id: "price", label: "Price / value", description: "Is the price fair for the size and the area?", defaultWeight: 7 },
  { id: "earthquakeRisk", label: "Earthquake risk", description: "Building age, zone and location risk.", defaultWeight: 10 },
  { id: "buildingCodeCompliance", label: "Earthquake code compliance", description: "Estimated from the building age (pre-2000, 2007, 2018 codes).", defaultWeight: 9 },
  { id: "transportation", label: "Transportation", description: "Metro, bus stops, main roads and airport distance.", defaultWeight: 6 },
  { id: "socialEnvironment", label: "Social environment", description: "Schools, hospitals, markets, parks and shopping.", defaultWeight: 6 },
  { id: "livingQuality", label: "Living quality", description: "Site facilities, security, parking, elevator, balcony.", defaultWeight: 5 },
  { id: "neighborhoodProfile", label: "Neighborhood profile", description: "Demographics: average age, education, population.", defaultWeight: 3 },
];

// Returns { price: 7, earthquakeRisk: 10, ... }, using defaults for anything not saved yet.
async function loadWeights() {
  const stored = await chrome.storage.local.get(STORAGE_KEY);
  const saved = stored[STORAGE_KEY] ?? {};
  const weights = {};
  for (const criterion of CRITERIA) {
    weights[criterion.id] = saved[criterion.id] ?? criterion.defaultWeight;
  }
  return weights;
}

async function saveWeights(weights) {
  await chrome.storage.local.set({ [STORAGE_KEY]: weights });
}

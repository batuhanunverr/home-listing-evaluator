// Shared by the options page now, and by the AI scoring step later.

const STORAGE_KEY = "criteriaWeights";

// weight: 0 = ignore this criterion, 10 = extremely important to me.
const CRITERIA = [
  { id: "price", label: "Fiyat / değer", description: "Fiyat, metrekare ve bölgeye göre makul mü?", defaultWeight: 7 },
  { id: "earthquakeRisk", label: "Deprem riski", description: "Bina yaşı, bölge ve konum riski.", defaultWeight: 10 },
  { id: "buildingCodeCompliance", label: "Deprem yönetmeliği uyumu", description: "Bina yaşından tahmin edilir (2000 öncesi, 2007 ve 2018 yönetmelikleri).", defaultWeight: 9 },
  { id: "transportation", label: "Ulaşım", description: "Metro, otobüs durakları, ana yollar ve havalimanı mesafesi.", defaultWeight: 6 },
  { id: "socialEnvironment", label: "Sosyal çevre", description: "Okul, hastane, market, park ve alışveriş merkezleri.", defaultWeight: 6 },
  { id: "livingQuality", label: "Yaşam kalitesi", description: "Site olanakları, güvenlik, otopark, asansör, balkon.", defaultWeight: 5 },
  { id: "neighborhoodProfile", label: "Mahalle profili", description: "Demografik veriler: ortalama yaş, eğitim, nüfus.", defaultWeight: 3 },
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

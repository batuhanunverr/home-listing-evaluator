const listElement = document.getElementById("criteriaList");
const savedMessage = document.getElementById("savedMessage");
const resetButton = document.getElementById("resetButton");

let weights = {};
let savedMessageTimer;

const apiKeyInput = document.getElementById("apiKeyInput");
const keyStatus = document.getElementById("keyStatus");

resetButton.addEventListener("click", onResetClick);
document.getElementById("saveKeyButton").addEventListener("click", onSaveKeyClick);
document.getElementById("clearKeyButton").addEventListener("click", onClearKeyClick);
const modelSelect = document.getElementById("modelSelect");
const modelStatus = document.getElementById("modelStatus");

document.getElementById("testButton").addEventListener("click", onTestClick);
document.getElementById("clearSavedButton").addEventListener("click", onClearSavedClick);
document.getElementById("listModelsButton").addEventListener("click", onListModelsClick);
modelSelect.addEventListener("change", () => saveModel(modelSelect.value));
init();

async function init() {
  weights = await loadWeights();
  renderRows();
  showKeyStatus(await loadApiKey());
  setModelOptions([], await loadModel());
  await refreshSavedCount();
}

async function refreshSavedCount() {
  const count = await countSavedEvaluations();
  document.getElementById("savedCount").textContent =
    count === 0 ? "Kayıtlı değerlendirme yok." : `${count} ilanın değerlendirmesi kayıtlı.`;
}

async function onClearSavedClick() {
  if (!confirm("Kayıtlı tüm değerlendirmeler silinsin mi? Bu işlem geri alınamaz.")) return;
  await clearSavedEvaluations();
  await refreshSavedCount();
}

// Fills the dropdown. The saved model is always included, even before we have listed anything.
function setModelOptions(modelIds, selectedModel) {
  const ids = modelIds.includes(selectedModel) ? modelIds : [selectedModel, ...modelIds];
  modelSelect.replaceChildren(
    ...ids.map((id) => {
      const option = document.createElement("option");
      option.value = id;
      option.textContent = id;
      return option;
    })
  );
  modelSelect.value = selectedModel;
}

async function onListModelsClick() {
  const apiKey = await loadApiKey();
  if (!apiKey) {
    modelStatus.className = "key-status";
    modelStatus.textContent = "Önce bir API anahtarı kaydet.";
    return;
  }
  modelStatus.className = "key-status";
  modelStatus.textContent = "Modeller getiriliyor...";
  try {
    const modelIds = await listGeminiModels(apiKey);
    setModelOptions(modelIds, await loadModel());
    modelStatus.className = "key-status ok";
    modelStatus.textContent = `${modelIds.length} model bulundu. "flash-lite" adı geçenler genelde en hızlısıdır.`;
  } catch (error) {
    modelStatus.className = "key-status";
    modelStatus.textContent = "Hata: " + error.message;
  }
}

// We never put the saved key back into the input; we only say whether one exists.
function showKeyStatus(apiKey) {
  keyStatus.textContent = apiKey ? "Anahtar kaydedildi ✓" : "Henüz anahtar kaydedilmedi.";
  keyStatus.className = "key-status" + (apiKey ? " ok" : "");
}

async function onSaveKeyClick() {
  const apiKey = apiKeyInput.value.trim();
  if (!apiKey) return;
  await saveApiKey(apiKey);
  apiKeyInput.value = "";
  showKeyStatus(apiKey);
}

async function onTestClick() {
  const testButton = document.getElementById("testButton");
  const testResult = document.getElementById("testResult");

  const apiKey = await loadApiKey();
  testResult.hidden = false;
  if (!apiKey) {
    testResult.className = "test-result error";
    testResult.textContent = "Önce bir API anahtarı kaydet.";
    return;
  }

  testButton.disabled = true;
  testResult.className = "test-result";
  testResult.textContent = "Gemini'ye bağlanılıyor...";
  try {
    const startedAt = Date.now();
    const model = await loadModel();
    const answer = await askGemini(apiKey, model, "Tek kelimeyle Türkçe selam ver.");
    const seconds = ((Date.now() - startedAt) / 1000).toFixed(1);
    testResult.className = "test-result ok";
    testResult.textContent = `Bağlantı başarılı (${model}, ${seconds} sn). Gemini dedi ki: ` + answer;
  } catch (error) {
    testResult.className = "test-result error";
    testResult.textContent = "Hata: " + error.message;
  } finally {
    testButton.disabled = false;
  }
}

async function onClearKeyClick() {
  await clearApiKey();
  apiKeyInput.value = "";
  showKeyStatus("");
}

function renderRows() {
  listElement.replaceChildren(...CRITERIA.map(buildRow));
}

function buildRow(criterion) {
  const row = document.createElement("div");
  row.className = "criterion";

  const label = document.createElement("span");
  label.className = "criterion-label";
  label.textContent = criterion.label;

  const value = document.createElement("span");
  value.className = "criterion-value";
  value.textContent = weights[criterion.id];

  const top = document.createElement("div");
  top.className = "criterion-top";
  top.append(label, value);

  const description = document.createElement("p");
  description.className = "criterion-description";
  description.textContent = criterion.description;

  const slider = document.createElement("input");
  slider.type = "range";
  slider.min = 0;
  slider.max = 10;
  slider.step = 1;
  slider.value = weights[criterion.id];
  slider.addEventListener("input", () => onSliderChange(criterion.id, slider.value, value));

  row.append(top, description, slider);
  return row;
}

async function onSliderChange(criterionId, newValue, valueElement) {
  weights[criterionId] = Number(newValue);
  valueElement.textContent = newValue;
  await saveWeights(weights);
  flashSavedMessage();
}

async function onResetClick() {
  weights = Object.fromEntries(CRITERIA.map((c) => [c.id, c.defaultWeight]));
  await saveWeights(weights);
  renderRows();
  flashSavedMessage();
}

function flashSavedMessage() {
  savedMessage.hidden = false;
  clearTimeout(savedMessageTimer);
  savedMessageTimer = setTimeout(() => (savedMessage.hidden = true), 1200);
}

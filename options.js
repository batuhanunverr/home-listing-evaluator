const listElement = document.getElementById("criteriaList");
const savedMessage = document.getElementById("savedMessage");
const resetButton = document.getElementById("resetButton");

let weights = {};
let savedMessageTimer;

resetButton.addEventListener("click", onResetClick);
init();

async function init() {
  weights = await loadWeights();
  renderRows();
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

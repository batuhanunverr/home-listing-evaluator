// Looks up an ESTIMATED ground stiffness (Vs30) for the listing's coordinates.
// Vs30 = average shear-wave velocity of the top 30 m of ground, in m/s. Lower = softer ground.
//
// Source: USGS Global Vs30 Mosaic, a public ArcGIS REST service.
// Be aware of what this is: a ~1 km model derived from the terrain slope, NOT a measurement.
// It is a weak hint about a neighbourhood, never proof about one building.

const USGS_VS30_URL = "https://earthquake.usgs.gov/arcgis/rest/services/eq/vs30_mosaic/MapServer/identify";
const GROUND_TIMEOUT_MS = 15000;
const OCEAN_CLASS_VALUE = 6; // the service's legend bin "600 (transparent-mostly ocean)"

// Soil classes of the Turkish building code TBDY 2018 (table 16.1), by Vs30 alone.
// The code has extra conditions for some classes, so this is only a rough indication.
function vs30ToSoilClass(vs30) {
  if (vs30 > 1500) return "ZA";
  if (vs30 > 760) return "ZB";
  if (vs30 > 360) return "ZC";
  if (vs30 > 180) return "ZD";
  return "ZE";
}

// Returns { vs30, soilClass, source, method, resolution } or null if anything goes wrong.
// Ground data is optional: a failure here must never stop the evaluation.
async function fetchGroundEstimate(coordinates) {
  if (!coordinates || !Number.isFinite(coordinates.lat) || !Number.isFinite(coordinates.lon)) return null;
  const { lat, lon } = coordinates;

  // "identify" asks an ArcGIS map service: what is under this point?
  const params = new URLSearchParams({
    f: "json",
    geometry: JSON.stringify({ x: lon, y: lat, spatialReference: { wkid: 4326 } }),
    geometryType: "esriGeometryPoint",
    sr: "4326",
    layers: "all",
    tolerance: "1",
    mapExtent: `${lon - 0.05},${lat - 0.05},${lon + 0.05},${lat + 0.05}`, // the service requires a view window
    imageDisplay: "400,400,96",
    returnGeometry: "false",
  });

  try {
    const response = await fetch(`${USGS_VS30_URL}?${params}`, { signal: AbortSignal.timeout(GROUND_TIMEOUT_MS) });
    if (!response.ok) return null;
    const data = await response.json();

    const attributes = data.results?.[0]?.attributes;
    const vs30 = Number(attributes?.["Classify.Pixel Value"]);
    const classValue = Number(attributes?.["Classify.Class value"]);
    if (!Number.isFinite(vs30) || vs30 <= 0 || classValue === OCEAN_CLASS_VALUE) return null;

    return {
      vs30,
      soilClass: vs30ToSoilClass(vs30),
      source: "USGS Global Vs30 Mosaic",
      method: "topografik eğimden türetilmiş küresel tahmin, ölçüm değil",
      resolution: "yaklaşık 1 km",
    };
  } catch {
    return null; // network error, timeout, or an unexpected answer
  }
}

// Keyless live weather & estimated soil moisture auto-fill via Open-Meteo.

const WMO_LABELS = {
  0: "Clear sky",
  1: "Mainly clear",
  2: "Partly cloudy",
  3: "Overcast",
  45: "Foggy",
  48: "Rime fog",
  51: "Light drizzle",
  53: "Moderate drizzle",
  55: "Dense drizzle",
  61: "Light rain",
  63: "Moderate rain",
  65: "Heavy rain",
  71: "Light snow",
  73: "Snow",
  75: "Heavy snow",
  80: "Rain showers",
  81: "Moderate showers",
  82: "Heavy showers",
  95: "Thunderstorm",
  96: "Thunderstorm & hail",
  99: "Severe thunderstorm",
};

function describeWeatherCode(code) {
  return WMO_LABELS[code] || "Current conditions";
}

async function fetchForecast(latitude, longitude, resolvedLocation) {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(latitude)}` +
    `&longitude=${encodeURIComponent(longitude)}` +
    `&current=temperature_2m,relative_humidity_2m,precipitation,weather_code,wind_speed_10m,soil_moisture_0_to_1cm` +
    `&timezone=auto`;

  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Weather API responded with HTTP ${res.status}.`);
  }
  const data = await res.json();
  const current = data?.current;
  if (!current) {
    throw new Error("Weather API did not return current observations.");
  }

  const tempC =
    current.temperature_2m !== undefined && current.temperature_2m !== null
      ? Number(Number(current.temperature_2m).toFixed(1))
      : null;

  const humidityPct =
    current.relative_humidity_2m !== undefined &&
    current.relative_humidity_2m !== null
      ? Math.round(Number(current.relative_humidity_2m))
      : null;

  // Open-Meteo returns volumetric water content in m3/m3 (0.0 - 1.0).
  // Scale to percentage (0-100%) clamped safely.
  const rawSoil = current.soil_moisture_0_to_1cm;
  const soilMoisturePct =
    rawSoil !== undefined && rawSoil !== null
      ? Math.min(100, Math.max(0, Math.round(Number(rawSoil) * 100)))
      : null;

  return {
    locationName: resolvedLocation,
    latitude,
    longitude,
    temperature: tempC,
    humidity: humidityPct,
    soilMoisture: soilMoisturePct,
    precipitationMm: Number(current.precipitation ?? 0),
    windSpeedKmh: Number(current.wind_speed_10m ?? 0),
    conditionText: describeWeatherCode(current.weather_code),
    fetchedAt: new Date().toISOString(),
  };
}

export async function fetchWeatherByCity(cityQuery) {
  const cleaned = String(cityQuery || "").trim();
  if (!cleaned) {
    throw new Error(
      "Enter a farm location (e.g., Nashik, Bengaluru, or Fresno) or use GPS.",
    );
  }

  // Open-Meteo geocoder works best with primary city name before comma if full address fails.
  const candidates = [cleaned];
  if (cleaned.includes(",")) {
    candidates.push(cleaned.split(",")[0].trim());
  }

  let place = null;
  for (const name of candidates) {
    const geoRes = await fetch(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=1&language=en&format=json`,
    );
    if (!geoRes.ok) continue;
    const geoData = await geoRes.json();
    if (geoData?.results?.length > 0) {
      place = geoData.results[0];
      break;
    }
  }

  if (!place) {
    throw new Error(
      `Could not find coordinates for "${cleaned}". Try a nearby city name or click Use GPS.`,
    );
  }

  const label = [place.name, place.admin1, place.country]
    .filter(Boolean)
    .join(", ");
  return fetchForecast(place.latitude, place.longitude, label);
}

export function fetchWeatherByGPS() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("Geolocation is not supported in this browser."));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const lat = Number(pos.coords.latitude.toFixed(4));
          const lon = Number(pos.coords.longitude.toFixed(4));
          const data = await fetchForecast(lat, lon, `GPS (${lat}, ${lon})`);
          resolve(data);
        } catch (err) {
          reject(err);
        }
      },
      (err) => {
        const message =
          err?.code === 1
            ? "Location permission denied. Type a city name instead."
            : "Could not read GPS location. Try typing your city name.";
        reject(new Error(message));
      },
      { timeout: 10000, enableHighAccuracy: false },
    );
  });
}

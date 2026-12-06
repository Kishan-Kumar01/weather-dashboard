const API = {
  geocoding: "https://geocoding-api.open-meteo.com/v1/search",
  forecast: "https://api.open-meteo.com/v1/forecast"
};

const HISTORY_KEY = "weatherly-search-history";
const MAX_HISTORY = 6;
let selectedUnit = "c";
let currentWeather = null;

const elements = {
  form: document.querySelector("#search-form"),
  input: document.querySelector("#city-input"),
  searchButton: document.querySelector("#search-button"),
  history: document.querySelector("#history-list"),
  error: document.querySelector("#error-message"),
  content: document.querySelector("#weather-content"),
  loading: document.querySelector("#loading-overlay"),
  city: document.querySelector("#city-name"),
  date: document.querySelector("#current-date"),
  icon: document.querySelector("#current-icon"),
  temp: document.querySelector("#current-temp"),
  condition: document.querySelector("#condition"),
  feels: document.querySelector("#feels-like"),
  metricFeels: document.querySelector("#metric-feels"),
  humidity: document.querySelector("#humidity"),
  wind: document.querySelector("#wind"),
  clouds: document.querySelector("#cloud-cover"),
  forecast: document.querySelector("#forecast-grid"),
  unitButtons: document.querySelectorAll(".unit-button")
};

const weatherCodes = {
  0: ["Clear sky", "☀️"], 1: ["Mainly clear", "🌤️"], 2: ["Partly cloudy", "⛅"],
  3: ["Overcast", "☁️"], 45: ["Fog", "🌫️"], 48: ["Rime fog", "🌫️"],
  51: ["Light drizzle", "🌦️"], 53: ["Drizzle", "🌦️"], 55: ["Dense drizzle", "🌧️"],
  56: ["Freezing drizzle", "🌧️"], 57: ["Freezing drizzle", "🌧️"],
  61: ["Slight rain", "🌦️"], 63: ["Moderate rain", "🌧️"], 65: ["Heavy rain", "🌧️"],
  66: ["Freezing rain", "🌧️"], 67: ["Heavy freezing rain", "🌧️"],
  71: ["Slight snow", "🌨️"], 73: ["Moderate snow", "❄️"], 75: ["Heavy snow", "❄️"],
  77: ["Snow grains", "❄️"], 80: ["Rain showers", "🌦️"], 81: ["Rain showers", "🌧️"],
  82: ["Heavy showers", "⛈️"], 85: ["Snow showers", "🌨️"], 86: ["Heavy snow showers", "❄️"],
  ила: ["Thunderstorm", "⛈️"], 95: ["Thunderstorm", "⛈️"], 96: ["Thunderstorm with hail", "⛈️"],
  99: ["Thunderstorm with hail", "⛈️"]
};

function getWeatherInfo(code) {
  return weatherCodes[code] || ["Variable conditions", "🌤️"];
}

function convertTemperature(celsius) {
  return selectedUnit === "f" ? (celsius * 9 / 5) + 32 : celsius;
}

function rounded(value) {
  return Math.round(value);
}

function showError(message) {
  elements.error.textContent = message;
  elements.error.hidden = false;
}

function clearError() {
  elements.error.hidden = true;
  elements.error.textContent = "";
}

function setLoading(isLoading) {
  elements.loading.hidden = !isLoading;
  elements.content.setAttribute("aria-busy", String(isLoading));
  elements.searchButton.disabled = isLoading;
  elements.searchButton.textContent = isLoading ? "Loading..." : "Search →";
}

async function fetchJson(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Request failed (${response.status}). Please try again.`);
  }
  return response.json();
}

async function findCity(cityName) {
  const params = new URLSearchParams({
    name: cityName.trim(),
    count: "1",
    language: "en",
    format: "json"
  });
  const data = await fetchJson(`${API.geocoding}?${params}`);
  if (!data.results || data.results.length === 0) {
    throw new Error(`We couldn't find "${cityName}". Check the spelling or try another city.`);
  }
  return data.results[0];
}

async function fetchWeather(latitude, longitude) {
  const params = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    current: "temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,cloud_cover,wind_speed_10m",
    daily: "weather_code,temperature_2m_max,temperature_2m_min",
    forecast_days: "5",
    timezone: "auto"
  });
  return fetchJson(`${API.forecast}?${params}`);
}

function formatDate(dateString, options) {
  // Date-only values are parsed at local noon to avoid timezone day shifts.
  const date = new Date(`${dateString}T12:00:00`);
  return new Intl.DateTimeFormat(undefined, options).format(date);
}

function updateTemperatureDisplay() {
  if (!currentWeather) return;
  const current = currentWeather.current;
  const unit = selectedUnit === "f" ? "°F" : "°C";
  elements.temp.textContent = rounded(convertTemperature(current.temperature_2m));
  elements.feels.textContent = rounded(convertTemperature(current.apparent_temperature));
  elements.metricFeels.textContent = rounded(convertTemperature(current.apparent_temperature));
  elements.condition.setAttribute("aria-label", `${elements.condition.textContent}, temperature ${elements.temp.textContent} ${unit}`);
  renderForecast(currentWeather.daily);
}

function renderForecast(daily) {
  elements.forecast.replaceChildren();
  daily.time.forEach((date, index) => {
    const [description, icon] = getWeatherInfo(daily.weather_code[index]);
    const card = document.createElement("article");
    card.className = "forecast-card";

    const day = document.createElement("span");
    day.className = "forecast-day";
    day.textContent = index === 0 ? "Today" : formatDate(date, { weekday: "short" });

    const symbol = document.createElement("span");
    symbol.className = "forecast-icon";
    symbol.textContent = icon;
    symbol.setAttribute("role", "img");
    symbol.setAttribute("aria-label", description);

    const high = document.createElement("strong");
    high.textContent = `${rounded(convertTemperature(daily.temperature_2m_max[index]))}°`;

    const range = document.createElement("span");
    range.className = "forecast-range";
    range.textContent = `${rounded(convertTemperature(daily.temperature_2m_min[index]))}° / ${rounded(convertTemperature(daily.temperature_2m_max[index]))}°`;

    card.append(day, symbol, high, range);
    elements.forecast.append(card);
  });
}

function renderWeather(city, weather) {
  currentWeather = weather;
  const current = weather.current;
  const [description, icon] = getWeatherInfo(current.weather_code);

  elements.city.textContent = [city.name, city.admin1, city.country].filter(Boolean)
    .filter((value, index, arr) => arr.indexOf(value) === index).join(", ");
  elements.date.textContent = new Intl.DateTimeFormat(undefined, {
    weekday: "long", month: "long", day: "numeric", hour: "numeric", minute: "2-digit",
    timeZone: weather.timezone
  }).format(new Date(current.time));
  elements.icon.textContent = icon;
  elements.icon.setAttribute("aria-label", description);
  elements.condition.textContent = description;
  elements.humidity.textContent = current.relative_humidity_2m;
  elements.wind.textContent = rounded(current.wind_speed_10m);
  elements.clouds.textContent = current.cloud_cover;
  updateTemperatureDisplay();
}

function readHistory() {
  try {
    const parsed = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
    return Array.isArray(parsed) ? parsed.filter(item => typeof item === "string") : [];
  } catch {
    return [];
  }
}

function saveToHistory(cityName) {
  const history = readHistory().filter(name => name.toLowerCase() !== cityName.toLowerCase());
  history.unshift(cityName);
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history.slice(0, MAX_HISTORY)));
  } catch (error) {
    console.warn("Search history could not be saved:", error);
  }
  renderHistory();
}

function renderHistory() {
  const history = readHistory();
  elements.history.replaceChildren();
  if (history.length === 0) {
    const empty = document.createElement("span");
    empty.className = "history-empty";
    empty.textContent = "Your searches will appear here";
    elements.history.append(empty);
    return;
  }
  history.forEach(name => {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "history-chip";
    chip.textContent = name;
    chip.addEventListener("click", () => loadCity(name));
    elements.history.append(chip);
  });
}

async function loadCity(cityName) {
  const cleanName = cityName.trim();
  if (!cleanName) {
    showError("Please enter a city name before searching.");
    elements.input.focus();
    return;
  }

  clearError();
  setLoading(true);
  try {
    const city = await findCity(cleanName);
    const weather = await fetchWeather(city.latitude, city.longitude);
    if (!weather.current || !weather.daily) {
      throw new Error("Weather data is temporarily unavailable. Please try again.");
    }
    renderWeather(city, weather);
    saveToHistory(city.name);
    elements.input.value = "";
  } catch (error) {
    console.error("Weather lookup failed:", error);
    showError(error instanceof TypeError
      ? "Unable to connect. Check your internet connection and try again."
      : error.message || "Something went wrong. Please try again.");
  } finally {
    setLoading(false);
  }
}

elements.form.addEventListener("submit", event => {
  event.preventDefault();
  loadCity(elements.input.value);
});

elements.unitButtons.forEach(button => {
  button.addEventListener("click", () => {
    selectedUnit = button.dataset.unit;
    elements.unitButtons.forEach(item => {
      const active = item === button;
      item.classList.toggle("active", active);
      item.setAttribute("aria-pressed", String(active));
    });
    updateTemperatureDisplay();
  });
});

renderHistory();
loadCity("New Delhi");

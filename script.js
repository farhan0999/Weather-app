// ===================== API CONFIG =====================
// Your API key – embedded here for learning purposes.
// In a real project NEVER expose API keys in frontend code.
const API_KEY = '43628f27bec5d9de3423a776101e0e20';
const BASE_URL = 'https://api.openweathermap.org/data/2.5';

// DOM Elements
const cityInput = document.getElementById('cityInput');
const searchBtn = document.getElementById('searchBtn');
const geolocationBtn = document.getElementById('geolocationBtn');
const unitToggleBtn = document.getElementById('unitToggle');
const darkModeToggleBtn = document.getElementById('darkModeToggle');

const loadingEl = document.getElementById('loading');
const errorEl = document.getElementById('error');
const weatherContainer = document.getElementById('weatherContainer');
const forecastContainer = document.getElementById('forecastContainer');
const recentCitiesDiv = document.getElementById('recentCities');

// State
let isMetric = true; // true = Celsius, false = Fahrenheit
let currentCity = '';

// ===================== UTILITY FUNCTIONS =====================
function showLoading() {
  loadingEl.style.display = 'block';
  errorEl.style.display = 'none';
  weatherContainer.style.display = 'none';
  forecastContainer.style.display = 'none';
}

function hideLoading() {
  loadingEl.style.display = 'none';
}

function showError(message) {
  errorEl.textContent = message;
  errorEl.style.display = 'block';
  weatherContainer.style.display = 'none';
  forecastContainer.style.display = 'none';
}

function clearError() {
  errorEl.style.display = 'none';
}

// Convert temperature
function convertTemp(celsius) {
  return isMetric ? celsius : (celsius * 9/5) + 32;
}

function unitSymbol() {
  return isMetric ? '°C' : '°F';
}

function windUnit() {
  return isMetric ? 'm/s' : 'mph';
}

// Convert m/s to mph
function convertWindSpeed(mps) {
  return isMetric ? mps : (mps * 2.237).toFixed(1);
}

// Get local time from UTC + timezone offset (seconds)
function getLocalTime(utcTimestamp, timezoneOffset) {
  const localDate = new Date((utcTimestamp + timezoneOffset) * 1000);
  return localDate.toLocaleString('en-US', {
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  });
}

// ===================== API CALLS =====================
async function fetchWeather(city) {
  const units = isMetric ? 'metric' : 'imperial';
  const response = await fetch(
    `${BASE_URL}/weather?q=${encodeURIComponent(city)}&appid=${API_KEY}&units=${units}`
  );
  if (!response.ok) {
    if (response.status === 404) throw new Error('City not found. Please check spelling.');
    throw new Error('Failed to fetch weather data.');
  }
  return response.json();
}

async function fetchForecast(city) {
  const units = isMetric ? 'metric' : 'imperial';
  const response = await fetch(
    `${BASE_URL}/forecast?q=${encodeURIComponent(city)}&appid=${API_KEY}&units=${units}`
  );
  if (!response.ok) throw new Error('Could not load forecast.');
  return response.json();
}

// Get weather by coordinates (for geolocation)
async function fetchWeatherByCoords(lat, lon) {
  const units = isMetric ? 'metric' : 'imperial';
  const response = await fetch(
    `${BASE_URL}/weather?lat=${lat}&lon=${lon}&appid=${API_KEY}&units=${units}`
  );
  if (!response.ok) throw new Error('Could not fetch weather for your location.');
  return response.json();
}

async function fetchForecastByCoords(lat, lon) {
  const units = isMetric ? 'metric' : 'imperial';
  const response = await fetch(
    `${BASE_URL}/forecast?lat=${lat}&lon=${lon}&appid=${API_KEY}&units=${units}`
  );
  if (!response.ok) throw new Error('Could not fetch forecast for your location.');
  return response.json();
}

// ===================== DISPLAY FUNCTIONS =====================
function displayWeather(data) {
  document.getElementById('cityName').textContent = data.name + ', ' + data.sys.country;
  
  // Local time
  const localTimeStr = getLocalTime(data.dt, data.timezone);
  document.getElementById('localTime').textContent = `🕒 ${localTimeStr}`;

  // Weather icon
  const iconCode = data.weather[0].icon;
  document.getElementById('weatherIcon').src = `https://openweathermap.org/img/wn/${iconCode}@2x.png`;
  
  // Temperature
  const temp = Math.round(data.main.temp);
  document.getElementById('temperature').textContent = temp;
  document.getElementById('unitSymbol').textContent = unitSymbol();

  // Description
  document.getElementById('weatherDescription').textContent = data.weather[0].description;

  // Details
  document.getElementById('humidity').textContent = data.main.humidity + '%';
  const windVal = convertWindSpeed(data.wind.speed);
  document.getElementById('windSpeed').textContent = windVal + ' ' + windUnit();
  document.getElementById('condition').textContent = data.weather[0].main;

  weatherContainer.style.display = 'block';
}

function displayForecast(forecastData) {
  const forecastDaysDiv = document.getElementById('forecastDays');
  forecastDaysDiv.innerHTML = '';

  // OpenWeather 5-day/3-hour gives data every 3 hours.
  // We'll pick one entry per day (around 12:00) to get a daily icon and temp.
  const dailyMap = new Map();

  forecastData.list.forEach(item => {
    const date = new Date(item.dt * 1000);
    const dayKey = date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
    // Prefer the entry closest to 12:00 local time (approximate)
    if (!dailyMap.has(dayKey) || Math.abs(date.getHours() - 12) < Math.abs(dailyMap.get(dayKey).hours - 12)) {
      dailyMap.set(dayKey, {
        temp: Math.round(item.main.temp),
        icon: item.weather[0].icon,
        description: item.weather[0].main,
        hours: date.getHours(),
        dt: item.dt
      });
    }
  });

  // Take only first 5 days
  const daysArray = Array.from(dailyMap.entries()).slice(0, 5);

  daysArray.forEach(([dayName, dayData]) => {
    const dayEl = document.createElement('div');
    dayEl.className = 'forecast-day';
    dayEl.innerHTML = `
      <div class="day-name">${dayName.split(',')[0]}</div>
      <img src="https://openweathermap.org/img/wn/${dayData.icon}@2x.png" alt="${dayData.description}">
      <div class="temp">${dayData.temp}${unitSymbol()}</div>
    `;
    forecastDaysDiv.appendChild(dayEl);
  });

  forecastContainer.style.display = 'block';
}

// ===================== CORE OPERATIONS =====================
async function loadWeather(city) {
  clearError();
  showLoading();

  try {
    const weatherData = await fetchWeather(city);
    const forecastData = await fetchForecast(city);
    displayWeather(weatherData);
    displayForecast(forecastData);
    saveRecentCity(city);
    renderRecentCities();
    currentCity = city;
  } catch (err) {
    showError(err.message);
  } finally {
    hideLoading();
  }
}

async function loadWeatherByCoords(lat, lon) {
  clearError();
  showLoading();

  try {
    const weatherData = await fetchWeatherByCoords(lat, lon);
    const forecastData = await fetchForecastByCoords(lat, lon);
    displayWeather(weatherData);
    displayForecast(forecastData);
    currentCity = weatherData.name;
    saveRecentCity(currentCity);
    renderRecentCities();
  } catch (err) {
    showError(err.message);
  } finally {
    hideLoading();
  }
}

// Refresh weather for current city (when units change)
async function refreshWeather() {
  if (currentCity) {
    await loadWeather(currentCity);
  }
}

// ===================== LOCAL STORAGE (Recent Cities) =====================
const RECENT_KEY = 'weatherAppRecentCities';

function getRecentCities() {
  const stored = localStorage.getItem(RECENT_KEY);
  return stored ? JSON.parse(stored) : [];
}

function saveRecentCity(city) {
  let cities = getRecentCities();
  // Remove if already exists, add to front
  cities = cities.filter(c => c.toLowerCase() !== city.toLowerCase());
  cities.unshift(city);
  // Keep only last 5
  cities = cities.slice(0, 5);
  localStorage.setItem(RECENT_KEY, JSON.stringify(cities));
}

function renderRecentCities() {
  const cities = getRecentCities();
  recentCitiesDiv.innerHTML = '';
  cities.forEach(city => {
    const tag = document.createElement('span');
    tag.className = 'recent-city-tag';
    tag.textContent = city;
    tag.addEventListener('click', () => {
      cityInput.value = city;
      loadWeather(city);
    });
    recentCitiesDiv.appendChild(tag);
  });
}

// ===================== EVENT LISTENERS =====================
searchBtn.addEventListener('click', () => {
  const city = cityInput.value.trim();
  if (!city) {
    showError('Please enter a city name.');
    return;
  }
  loadWeather(city);
});

cityInput.addEventListener('keypress', (e) => {
  if (e.key === 'Enter') {
    searchBtn.click();
  }
});

geolocationBtn.addEventListener('click', () => {
  if (!navigator.geolocation) {
    showError('Geolocation is not supported by your browser.');
    return;
  }
  navigator.geolocation.getCurrentPosition(
    (position) => {
      const { latitude, longitude } = position.coords;
      loadWeatherByCoords(latitude, longitude);
    },
    () => {
      showError('Unable to retrieve your location. Please allow location access.');
    }
  );
});

unitToggleBtn.addEventListener('click', () => {
  isMetric = !isMetric;
  unitToggleBtn.textContent = isMetric ? '°C / °F' : '°F / °C';
  refreshWeather();
});

// Dark Mode Toggle
darkModeToggleBtn.addEventListener('click', () => {
  document.body.classList.toggle('dark-mode');
  document.body.classList.toggle('light-mode');
  const isDark = document.body.classList.contains('dark-mode');
  darkModeToggleBtn.textContent = isDark ? '☀️' : '🌙';
  localStorage.setItem('darkMode', isDark ? 'dark' : 'light');
});

// Initialize dark mode from local storage
(function initDarkMode() {
  const savedMode = localStorage.getItem('darkMode');
  if (savedMode === 'dark') {
    document.body.classList.remove('light-mode');
    document.body.classList.add('dark-mode');
    darkModeToggleBtn.textContent = '☀️';
  } else {
    document.body.classList.add('light-mode');
    document.body.classList.remove('dark-mode');
    darkModeToggleBtn.textContent = '🌙';
  }
})();

// Load recent cities on page load
renderRecentCities();

// Optional: load a default city (e.g., London) so the app isn't empty
window.addEventListener('load', () => {
  loadWeather('London');
});
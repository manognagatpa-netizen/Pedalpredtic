
// =============================================
// PEDALPREDICT
// Smart Mobility Demand Forecasting
// =============================================


// =============================================
// 1. API CONFIGURATION
// =============================================
const API_BASE_URL = window.location.origin;
// =============================================
// 2. APPLICATION NAVIGATION, ROLES & THEMES
// =============================================
const landingPage = document.getElementById("landingPage");
const stakeholderPage = document.getElementById("stakeholderPage");
const dashboard = document.getElementById("dashboard");
const exploreButton = document.getElementById("exploreButton");
const workspaceNav = document.getElementById("workspaceNav");
const activeRoleLabel = document.getElementById("activeRoleLabel");
const dashboardPages = document.querySelectorAll(".dashboard-page");
let currentRole = null;
const rolePages = {
    admin: ["overview", "analytics", "developer"],
    operator: ["prediction"],
    manager: ["overview", "analytics"]
};
const pageLabels = { overview: "Overview", prediction: "Demand Prediction", analytics: "Analytics & Monitoring", developer: "Developer Information" };

function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("pedalpredict-theme", theme);
    document.querySelectorAll(".theme-toggle").forEach(button => {
        button.textContent = theme === "dark" ? "☀" : "☾";
        button.title = theme === "dark" ? "Switch to light mode" : "Switch to dark mode";
    });
}
function toggleTheme() {
    applyTheme(document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark");
}
["themeToggle", "themeToggleSecondary", "themeToggleDashboard"].forEach(id => {
    const button = document.getElementById(id);
    if (button) button.addEventListener("click", toggleTheme);
});
applyTheme(localStorage.getItem("pedalpredict-theme") || "light");

function showScreen(screen) {
    [landingPage, stakeholderPage, dashboard].forEach(el => el.classList.add("hidden"));
    screen.classList.remove("hidden");
    window.scrollTo({ top: 0, behavior: "smooth" });
}
function openStakeholderSelection() {
    showScreen(stakeholderPage);
}
function showDashboardPage(pageName) {
    const allowed = rolePages[currentRole] || [];
    if (!allowed.includes(pageName)) return;
    dashboardPages.forEach(page => page.classList.toggle("active", page.id === pageName));
    workspaceNav.querySelectorAll("button").forEach(button => button.classList.toggle("active", button.dataset.page === pageName));
    if (pageName === "overview") loadOverviewData();
    if (pageName === "analytics") loadAnalyticsData();
}
function openDashboard(role) {
    currentRole = role;
    const names = { admin: "Admin", operator: "Bike Rental Operator", manager: "Manager" };
    activeRoleLabel.textContent = names[role] || "Dashboard";
    workspaceNav.innerHTML = "";
    (rolePages[role] || []).forEach((pageName, index) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "workspace-link";
        button.dataset.page = pageName;
        button.textContent = pageLabels[pageName];
        button.addEventListener("click", () => showDashboardPage(pageName));
        workspaceNav.appendChild(button);
    });
    showScreen(dashboard);
    showDashboardPage((rolePages[role] || ["overview"])[0]);
}

exploreButton.addEventListener("click", openStakeholderSelection);
document.querySelectorAll(".role-card").forEach(card => card.addEventListener("click", () => openDashboard(card.dataset.role)));
document.getElementById("backToRoles").addEventListener("click", openStakeholderSelection);

// The decorative opening sequence plays once per browser tab session.
const openingAnimation = document.getElementById("openingAnimation");
if (sessionStorage.getItem("pedalpredict-intro-seen")) {
    openingAnimation.remove();
} else {
    sessionStorage.setItem("pedalpredict-intro-seen", "yes");
    window.setTimeout(() => openingAnimation.classList.add("opening-done"), 2600);
    window.setTimeout(() => openingAnimation.remove(), 3300);
}

// =============================================
// 5. COMMON API HELPER
// =============================================

async function apiRequest(endpoint, options = {}) {

    const response = await fetch(
        `${API_BASE_URL}${endpoint}`,
        options
    );

    let data;

    try {
        data = await response.json();
    } catch {
        throw new Error("The server returned an invalid response.");
    }

    if (!response.ok) {

        let message = data.detail || data.message ||
            "Something went wrong.";

        if (Array.isArray(message)) {
            message = message
                .map(item => item.msg || JSON.stringify(item))
                .join(", ");
        }

        throw new Error(
            typeof message === "string"
                ? message
                : JSON.stringify(message)
        );

    }

    return data;

}


// Format numbers consistently

function formatNumber(value) {

    if (value === null || value === undefined ||
        !Number.isFinite(Number(value))) {
        return "--";
    }

    return Number(value).toLocaleString("en-US", {
        maximumFractionDigits: 2
    });

}


// =============================================
// 6. OVERVIEW DASHBOARD
// =============================================

async function loadOverviewData() {

    try {

        const data = await apiRequest(
            "/api/history/?limit=100"
        );

        document.getElementById("totalPredictions").textContent =
            data.total_records ?? 0;

        const history = data.history || [];

        if (history.length === 0) {

            document.getElementById("latestDemand").textContent = "--";

            document.getElementById("latestPredictionType").textContent =
                "No predictions available";

            document.getElementById("requiredCapacity").textContent = "--";

            document.getElementById("capacityDescription").textContent =
                "Generate a prediction first";

            document.getElementById("demandPattern").textContent = "--";

            document.getElementById("patternDescription").textContent =
                "No demand information available";

            return;

        }


        // Latest prediction

        const latest = history[0];

        const predictedDemand = Number(latest.predicted_demand);

        document.getElementById("latestDemand").textContent =
            formatNumber(predictedDemand);

        document.getElementById("latestPredictionType").textContent =
            `${String(latest.prediction_type).toUpperCase()} prediction | ${latest.prediction_date}`;


        // Demand category

        document.getElementById("demandPattern").textContent =
            latest.demand_category || "Not available";

        document.getElementById("patternDescription").textContent =
            "Based on the latest prediction";


        // Capacity recommendation

        await loadCapacityData(predictedDemand);

        console.log("Overview data loaded successfully.");

    } catch (error) {

        console.error("Overview error:", error);

        document.getElementById("totalPredictions").textContent = "Error";

        document.getElementById("latestDemand").textContent = "--";

        document.getElementById("latestPredictionType").textContent =
            "Unable to load history";

        document.getElementById("requiredCapacity").textContent = "--";

        document.getElementById("capacityDescription").textContent =
            "Unable to load capacity";

    }
    loadOverviewExtraSections();
}


// =============================================
// 7. CAPACITY PLANNING
// =============================================

async function loadCapacityData(predictedDemand) {

    try {

        const data = await apiRequest(
            "/api/capacity/recommend",
            {
                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify({

                    predicted_demand: predictedDemand,

                    safety_buffer_percent: 20

                })

            }
        );


        const capacity = data.capacity;

        document.getElementById("requiredCapacity").textContent =
            formatNumber(capacity.recommended_capacity);

        document.getElementById("capacityDescription").textContent =
            `Includes ${capacity.safety_buffer_percent}% safety buffer`;

    } catch (error) {

        console.error("Capacity error:", error);

        document.getElementById("requiredCapacity").textContent = "--";

        document.getElementById("capacityDescription").textContent =
            "Unable to calculate capacity";

    }

}


// =============================================
// 8. WEATHER MODE SWITCHING
// =============================================


// Hourly weather mode

const hourlyWeatherMode =
    document.getElementById("hourlyWeatherMode");

const hourlyManualWeather =
    document.getElementById("hourlyManualWeather");


// Daily weather mode

const dailyWeatherMode =
    document.getElementById("dailyWeatherMode");

const dailyManualWeather =
    document.getElementById("dailyManualWeather");


// Show or hide hourly manual weather inputs

hourlyWeatherMode.addEventListener("change", () => {

    if (hourlyWeatherMode.value === "manual") {

        hourlyManualWeather.classList.remove("hidden");

    } else {

        hourlyManualWeather.classList.add("hidden");

    }

});


// Show or hide daily manual weather inputs

dailyWeatherMode.addEventListener("change", () => {

    if (dailyWeatherMode.value === "manual") {

        dailyManualWeather.classList.remove("hidden");

    } else {

        dailyManualWeather.classList.add("hidden");

    }

});


// =============================================
// 9. GET WEATHER INPUTS
// =============================================


// Read weather inputs for either prediction form

function getWeatherData(prefix, mode) {

    if (mode === "automatic") {

        return {

            weather_source: "automatic",

            temperature: null,

            humidity: null,

            wind_speed: null,

            weather_situation: null

        };

    }


    const temperature =
        document.getElementById(`${prefix}Temperature`).value;

    const humidity =
        document.getElementById(`${prefix}Humidity`).value;

    const windSpeed =
        document.getElementById(`${prefix}WindSpeed`).value;

    const weatherSituation =
        document.getElementById(`${prefix}WeatherSituation`).value;


    // Check that every manual field is filled

    if (
        temperature === "" ||
        humidity === "" ||
        windSpeed === "" ||
        weatherSituation === ""
    ) {

        throw new Error(
            "Please enter all four manual weather details."
        );

    }


    const temperatureValue = Number(temperature);
    const humidityValue = Number(humidity);
    const windSpeedValue = Number(windSpeed);
    const situationValue = Number(weatherSituation);


    // Validate the input ranges used by the backend

    if (
        !Number.isFinite(temperatureValue) ||
        temperatureValue < -50 ||
        temperatureValue > 60
    ) {
        throw new Error(
            "Temperature must be between -50°C and 60°C."
        );
    }

    if (
        !Number.isFinite(humidityValue) ||
        humidityValue < 0 ||
        humidityValue > 100
    ) {
        throw new Error(
            "Humidity must be between 0 and 100."
        );
    }

    if (
        !Number.isFinite(windSpeedValue) ||
        windSpeedValue < 0
    ) {
        throw new Error(
            "Wind speed cannot be negative."
        );
    }

    if (
        !Number.isInteger(situationValue) ||
        situationValue < 1 ||
        situationValue > 4
    ) {
        throw new Error(
            "Select a valid weather situation."
        );
    }


    return {

        weather_source: "manual",

        temperature: temperatureValue,

        humidity: humidityValue,

        wind_speed: windSpeedValue,

        weather_situation: situationValue

    };

}


// =============================================
// 10. SET DEFAULT DATES
// =============================================

// Use the browser's local date rather than UTC.

function getLocalDateString() {

    const now = new Date();

    const year = now.getFullYear();

    const month = String(now.getMonth() + 1).padStart(2, "0");

    const day = String(now.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;

}


const today = getLocalDateString();

document.getElementById("predictionDate").value = today;

document.getElementById("dailyPredictionDate").value = today;


// =============================================
// 10A. AUTOMATIC WEATHER PREVIEW FOR SELECTED DATE
// =============================================

const weatherByDateCache = new Map();

function describeWeatherCode(code) {
    const value = Number(code);
    if (value === 0) return "Clear sky";
    if ([1, 2].includes(value)) return value === 1 ? "Mainly clear" : "Partly cloudy";
    if (value === 3) return "Overcast";
    if ([45, 48].includes(value)) return "Fog";
    if ([51, 53, 55, 56, 57].includes(value)) return "Drizzle";
    if ([61, 63, 65, 66, 67].includes(value)) return "Rain";
    if ([71, 73, 75, 77].includes(value)) return "Snow";
    if ([80, 81, 82].includes(value)) return "Rain showers";
    if ([85, 86].includes(value)) return "Snow showers";
    if ([95, 96, 99].includes(value)) return "Thunderstorm";
    return "Weather condition unavailable";
}

async function fetchWeatherForSelectedDate(selectedDate) {
    if (!selectedDate) throw new Error("Please select a date first.");
    if (weatherByDateCache.has(selectedDate)) return weatherByDateCache.get(selectedDate);
    const response = await apiRequest(`/api/weather/hourly?selected_date=${encodeURIComponent(selectedDate)}`);
    const records = Array.isArray(response.weather_records) ? response.weather_records : [];
    if (!records.length) throw new Error("Weather data is not available for this selected date.");
    weatherByDateCache.set(selectedDate, records);
    return records;
}

function setWeatherPreviewMessage(prefix, message, source = "Automatic") {
    const status = document.getElementById(`${prefix}WeatherStatus`);
    const sourceBadge = document.getElementById(`${prefix}WeatherSource`);
    if (status) status.textContent = message;
    if (sourceBadge) sourceBadge.textContent = source;
    ["Temperature", "Humidity", "Wind", "Condition"].forEach(metric => {
        const element = document.getElementById(`${prefix}Weather${metric}`);
        if (element) element.textContent = "—";
    });
}

async function updateHourlyWeatherPreview() {
    const panel = document.getElementById("hourlyWeatherPreview");
    if (hourlyWeatherMode.value !== "automatic") { panel.classList.add("hidden"); return; }
    panel.classList.remove("hidden");
    const selectedDate = document.getElementById("predictionDate").value;
    const selectedHour = Number(document.getElementById("predictionHour").value);
    setWeatherPreviewMessage("hourly", "Loading weather for the selected date and hour...");
    try {
        const records = await fetchWeatherForSelectedDate(selectedDate);
        const record = records.find(item => Number(item.hour) === selectedHour);
        if (!record) throw new Error("Weather data is unavailable for the selected hour. Try another date or use manual weather.");
        document.getElementById("hourlyWeatherStatus").textContent = `${selectedDate} at ${String(selectedHour).padStart(2, "0")}:00`;
        document.getElementById("hourlyWeatherSource").textContent = record.weather_source || "Open-Meteo";
        document.getElementById("hourlyWeatherTemperature").textContent = `${Number(record.temperature_c).toFixed(1)} °C`;
        document.getElementById("hourlyWeatherHumidity").textContent = `${Number(record.humidity_pct).toFixed(0)}%`;
        document.getElementById("hourlyWeatherWind").textContent = `${Number(record.wind_speed_kmh).toFixed(1)} km/h`;
        document.getElementById("hourlyWeatherCondition").textContent = describeWeatherCode(record.weather_code);
    } catch (error) { setWeatherPreviewMessage("hourly", error.message, "Unavailable"); }
}

async function updateDailyWeatherPreview() {
    const panel = document.getElementById("dailyWeatherPreview");
    if (dailyWeatherMode.value !== "automatic") { panel.classList.add("hidden"); return; }
    panel.classList.remove("hidden");
    const selectedDate = document.getElementById("dailyPredictionDate").value;
    setWeatherPreviewMessage("daily", "Loading weather summary for the selected date...");
    try {
        const records = await fetchWeatherForSelectedDate(selectedDate);
        const average = key => records.reduce((sum, item) => sum + Number(item[key] || 0), 0) / records.length;
        const conditionCounts = new Map();
        records.forEach(item => {
            const label = describeWeatherCode(item.weather_code);
            conditionCounts.set(label, (conditionCounts.get(label) || 0) + 1);
        });
        const commonCondition = [...conditionCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || "Unavailable";
        const sources = [...new Set(records.map(item => item.weather_source).filter(Boolean))];
        document.getElementById("dailyWeatherStatus").textContent = `${selectedDate} · ${records.length} hourly weather records`;
        document.getElementById("dailyWeatherSource").textContent = sources.join(" / ") || "Open-Meteo";
        document.getElementById("dailyWeatherTemperature").textContent = `${average("temperature_c").toFixed(1)} °C`;
        document.getElementById("dailyWeatherHumidity").textContent = `${average("humidity_pct").toFixed(0)}%`;
        document.getElementById("dailyWeatherWind").textContent = `${average("wind_speed_kmh").toFixed(1)} km/h`;
        document.getElementById("dailyWeatherCondition").textContent = commonCondition;
    } catch (error) { setWeatherPreviewMessage("daily", error.message, "Unavailable"); }
}

document.getElementById("predictionDate").addEventListener("change", updateHourlyWeatherPreview);
document.getElementById("predictionHour").addEventListener("change", updateHourlyWeatherPreview);
document.getElementById("dailyPredictionDate").addEventListener("change", updateDailyWeatherPreview);

hourlyWeatherMode.addEventListener("change", updateHourlyWeatherPreview);
dailyWeatherMode.addEventListener("change", updateDailyWeatherPreview);

// Load the default selected-date weather panels when the page initializes.
updateHourlyWeatherPreview();
updateDailyWeatherPreview();


// =============================================
// 11. HOURLY DEMAND PREDICTION
// =============================================

const predictButton =
    document.getElementById("predictButton");


predictButton.addEventListener("click", async () => {

    const date =
        document.getElementById("predictionDate").value;

    const hour =
        Number(document.getElementById("predictionHour").value);

    const workingday =
        document.getElementById("predictionWorkingday").value === "true";

    const weatherMode = hourlyWeatherMode.value;


    const resultElement =
        document.getElementById("predictedResult");

    const messageElement =
        document.getElementById("predictionMessage");


    // Validate date

    if (!date) {

        alert("Please select a prediction date.");

        return;

    }


    // Validate hour

    if (!Number.isInteger(hour) || hour < 0 || hour > 23) {

        alert("Please select a valid hour.");

        return;

    }


    let weatherData;

    try {

        weatherData = getWeatherData(
            "hourly",
            weatherMode
        );

    } catch (error) {

        alert(error.message);

        return;

    }


    // Prepare request

    const requestBody = {

        prediction_date: date,

        hour: hour,

        workingday: workingday,

        ...weatherData

    };


    predictButton.disabled = true;

    predictButton.textContent = "Predicting...";

    resultElement.textContent = "--";

    messageElement.textContent =
        "Connecting to the prediction service...";


    try {

        const data = await apiRequest(
            "/api/prediction/hourly",
            {

                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify(requestBody)

            }
        );


        // Actual backend response:
        // data.prediction.predicted_demand

        const result =
            data.prediction.predicted_demand;


        resultElement.textContent =
            formatNumber(result);


        messageElement.textContent =
            `${data.message} Category: ${data.prediction.demand_category || "Not available"}. Weather: ${data.weather_source || weatherMode}.`;


        console.log("Hourly prediction:", data);


        // Refresh overview after successful prediction

        await loadOverviewData();


    } catch (error) {

        console.error("Hourly prediction error:", error);

        resultElement.textContent = "Error";

        messageElement.textContent = error.message;

    } finally {

        predictButton.disabled = false;

        predictButton.textContent = "Predict Hourly Demand";

    }

});


// =============================================
// 12. DAILY DEMAND PREDICTION
// =============================================

const dailyPredictButton =
    document.getElementById("dailyPredictButton");


dailyPredictButton.addEventListener("click", async () => {

    const date =
        document.getElementById("dailyPredictionDate").value;

    const workingday =
        document.getElementById("dailyPredictionWorkingday").value === "true";

    const weatherMode = dailyWeatherMode.value;


    const resultElement =
        document.getElementById("dailyPredictedResult");

    const messageElement =
        document.getElementById("dailyPredictionMessage");


    if (!date) {

        alert("Please select a prediction date.");

        return;

    }


    let weatherData;

    try {

        weatherData = getWeatherData(
            "daily",
            weatherMode
        );

    } catch (error) {

        alert(error.message);

        return;

    }


    // Prepare daily request

    const requestBody = {

        prediction_date: date,

        workingday: workingday,

        ...weatherData

    };


    dailyPredictButton.disabled = true;

    dailyPredictButton.textContent = "Predicting...";

    resultElement.textContent = "--";

    messageElement.textContent =
        "Generating daily demand prediction...";


    try {

        const data = await apiRequest(
            "/api/prediction/daily",
            {

                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify(requestBody)

            }
        );


        // Actual backend response:
        // data.prediction.total_daily_demand

        const result =
            data.prediction.total_daily_demand;


        resultElement.textContent =
            formatNumber(result);


        messageElement.textContent =
            `${data.message} Weather: ${data.weather_source || weatherMode}.`;


        console.log("Daily prediction:", data);


        // Refresh overview after successful prediction

        await loadOverviewData();


    } catch (error) {

        console.error("Daily prediction error:", error);

        resultElement.textContent = "Error";

        messageElement.textContent = error.message;

    } finally {

        dailyPredictButton.disabled = false;

        dailyPredictButton.textContent = "Predict Daily Demand";

    }

});


// =============================================
// 13. ANALYTICS & MONITORING PAGE
// =============================================

// Store the latest actual-demand record created
// during the current browser session.

let latestActualDemandRecord = null;


// =============================================
// CREATE ANALYTICS TABLE
// =============================================

function createAnalyticsTable(headers, rows, extraClass = "") {

    const wrapper = document.createElement("div");
    wrapper.className = `analytics-table-wrapper ${extraClass}`.trim();

    const table = document.createElement("table");
    table.className = "analytics-table";

    const thead = document.createElement("thead");
    const headerRow = document.createElement("tr");

    headers.forEach(header => {

        const th = document.createElement("th");
        th.textContent = header;

        headerRow.appendChild(th);

    });

    thead.appendChild(headerRow);
    table.appendChild(thead);

    const tbody = document.createElement("tbody");

    rows.forEach(row => {

        const tr = document.createElement("tr");

        row.forEach(value => {

            const td = document.createElement("td");
            td.textContent = value ?? "--";

            tr.appendChild(td);

        });

        tbody.appendChild(tr);

    });

    table.appendChild(tbody);
    wrapper.appendChild(table);

    return wrapper;

}


// =============================================
// CREATE ANALYTICS SECTION
// =============================================

function createAnalyticsSection(title, description) {

    const section = document.createElement("div");

    section.className = "analytics-section";

    const heading = document.createElement("h2");
    heading.textContent = title;

    const paragraph = document.createElement("p");
    paragraph.textContent = description;

    section.appendChild(heading);
    section.appendChild(paragraph);

    return section;

}


// =============================================
// DISPLAY RESULT MESSAGE
// =============================================

function showAnalyticsMessage(element, message, type = "") {

    element.textContent = message;
    element.className = `analytics-result ${type}`;

}


// =============================================
// ACTUAL DEMAND RECORDING SECTION
// =============================================

function createActualDemandSection() {

    const section = createAnalyticsSection(
        "Actual Demand Recording",
        "Record actual bicycle rentals for a selected date and hour."
    );

    const form = document.createElement("div");
    form.className = "analytics-form";

    const fields = [

        {
            id: "actualDemandDate",
            label: "Recorded Date",
            type: "date"
        },

        {
            id: "actualDemandHour",
            label: "Hour (0–23)",
            type: "number",
            min: "0",
            max: "23",
            value: "8"
        },

        {
            id: "actualRentals",
            label: "Actual Bicycle Rentals",
            type: "number",
            min: "0",
            value: ""
        },

        {
            id: "actualDataSource",
            label: "Data Source",
            type: "text",
            value: "Manual"
        }

    ];

    fields.forEach(field => {

        const group = document.createElement("div");
        group.className = "analytics-field";

        const label = document.createElement("label");
        label.htmlFor = field.id;
        label.textContent = field.label;

        const input = document.createElement("input");

        input.type = field.type;
        input.id = field.id;

        if (field.min !== undefined) {
            input.min = field.min;
        }

        if (field.max !== undefined) {
            input.max = field.max;
        }

        if (field.value !== undefined) {
            input.value = field.value;
        }

        group.appendChild(label);
        group.appendChild(input);

        form.appendChild(group);

    });

    const button = document.createElement("button");

    button.type = "button";
    button.className = "analytics-button";
    button.textContent = "Record Actual Demand";

    const result = document.createElement("div");
    result.id = "actualDemandResult";
    result.className = "analytics-result";

    button.addEventListener("click", async () => {

        const date =
            document.getElementById("actualDemandDate").value;

        const hourValue =
            document.getElementById("actualDemandHour").value;

        const rentalsValue =
            document.getElementById("actualRentals").value;

        const source =
            document.getElementById("actualDataSource").value.trim();

        const hour = Number(hourValue);
        const rentals = Number(rentalsValue);

        if (!date || hourValue === "" || rentalsValue === "") {

            showAnalyticsMessage(
                result,
                "Please fill in all required fields.",
                "error"
            );

            return;

        }

        if (
            !Number.isInteger(hour) ||
            hour < 0 ||
            hour > 23
        ) {

            showAnalyticsMessage(
                result,
                "Hour must be between 0 and 23.",
                "error"
            );

            return;

        }

        if (
            !Number.isInteger(rentals) ||
            rentals < 0
        ) {

            showAnalyticsMessage(
                result,
                "Actual rentals must be a non-negative whole number.",
                "error"
            );

            return;

        }

        button.disabled = true;
        button.textContent = "Recording...";

        try {

            const data = await apiRequest(
                "/api/monitoring/actual-demand",
                {
                    method: "POST",

                    headers: {
                        "Content-Type": "application/json"
                    },

                    body: JSON.stringify({

                        recorded_date: date,
                        hour: hour,
                        actual_rentals: rentals,
                        data_source: source || "Manual"

                    })

                }
            );

            latestActualDemandRecord = {

                record_id: data.record_id,
                recorded_date: data.recorded_date,
                hour: data.hour,
                actual_rentals: data.actual_rentals

            };

            showAnalyticsMessage(
                result,
                `Actual demand recorded successfully.
Record ID: ${data.record_id}
Date: ${data.recorded_date}
Hour: ${data.hour}:00
Actual Rentals: ${formatNumber(data.actual_rentals)}`,
                "success"
            );

            // Enable anomaly detection using this record.
            updateAnomalyRecordInformation();

        } catch (error) {

            showAnalyticsMessage(
                result,
                error.message,
                "error"
            );

        } finally {

            button.disabled = false;
            button.textContent = "Record Actual Demand";

        }

    });

    section.appendChild(form);
    section.appendChild(button);
    section.appendChild(result);

    return section;

}


// =============================================
// UPDATE ACTUAL RECORD INFORMATION
// =============================================

function updateAnomalyRecordInformation() {

    const info = document.getElementById(
        "anomalyActualRecordInfo"
    );

    if (!info || !latestActualDemandRecord) {
        return;
    }

    info.textContent =
        `Latest actual record ID: ${latestActualDemandRecord.record_id}
        | Date: ${latestActualDemandRecord.recorded_date}
        | Hour: ${latestActualDemandRecord.hour}:00`;

}


// =============================================
// ANOMALY DETECTION SECTION
// =============================================

function createAnomalyDetectionSection(history) {

    const section = createAnalyticsSection(
        "Anomaly Detection",
        "Compare a saved hourly prediction with its matching actual demand record."
    );

    const hourlyPredictions = history.filter(item => {

        return String(item.prediction_type).toLowerCase() === "hourly";

    });

    const form = document.createElement("div");
    form.className = "analytics-form";

    // Prediction selection

    const predictionGroup = document.createElement("div");
    predictionGroup.className = "analytics-field";

    const predictionLabel = document.createElement("label");
    predictionLabel.htmlFor = "anomalyPredictionId";
    predictionLabel.textContent = "Select Hourly Prediction";

    const predictionSelect = document.createElement("select");
    predictionSelect.id = "anomalyPredictionId";

    const defaultOption = document.createElement("option");
    defaultOption.value = "";
    defaultOption.textContent = "Select a prediction";

    predictionSelect.appendChild(defaultOption);

    hourlyPredictions.forEach(item => {

        const option = document.createElement("option");

        option.value = item.id;

        option.textContent =
            `ID ${item.id} | ${item.prediction_date} | ` +
            `${String(item.hour).padStart(2, "0")}:00 | ` +
            `Demand ${formatNumber(item.predicted_demand)}`;

        predictionSelect.appendChild(option);

    });

    predictionGroup.appendChild(predictionLabel);
    predictionGroup.appendChild(predictionSelect);

    // Actual record information

    const actualGroup = document.createElement("div");
    actualGroup.className = "analytics-field";

    const actualLabel = document.createElement("label");
    actualLabel.textContent = "Actual Demand Record";

    const actualInfo = document.createElement("div");
    actualInfo.id = "anomalyActualRecordInfo";
    actualInfo.className = "analytics-result";

    actualInfo.textContent = latestActualDemandRecord
        ? `Latest actual record ID: ${latestActualDemandRecord.record_id}`
        : "Record actual demand above first.";

    actualGroup.appendChild(actualLabel);
    actualGroup.appendChild(actualInfo);

    // Threshold

    const thresholdGroup = document.createElement("div");
    thresholdGroup.className = "analytics-field";

    const thresholdLabel = document.createElement("label");
    thresholdLabel.htmlFor = "anomalyThreshold";
    thresholdLabel.textContent = "Deviation Threshold (%)";

    const thresholdInput = document.createElement("input");

    thresholdInput.type = "number";
    thresholdInput.id = "anomalyThreshold";
    thresholdInput.min = "0";
    thresholdInput.max = "100";
    thresholdInput.step = "0.1";
    thresholdInput.value = "20";

    thresholdGroup.appendChild(thresholdLabel);
    thresholdGroup.appendChild(thresholdInput);

    form.appendChild(predictionGroup);
    form.appendChild(actualGroup);
    form.appendChild(thresholdGroup);

    const button = document.createElement("button");

    button.type = "button";
    button.className = "analytics-button";
    button.textContent = "Detect Anomaly";

    const result = document.createElement("div");

    result.id = "anomalyDetectionResult";
    result.className = "analytics-result";

    button.addEventListener("click", async () => {

        if (!latestActualDemandRecord) {

            showAnalyticsMessage(
                result,
                "Please record actual demand before running anomaly detection.",
                "error"
            );

            return;

        }

        const predictionId =
            Number(predictionSelect.value);

        const threshold =
            Number(thresholdInput.value);

        if (!predictionId) {

            showAnalyticsMessage(
                result,
                "Please select an hourly prediction.",
                "error"
            );

            return;

        }

        if (
            !Number.isFinite(threshold) ||
            threshold < 0 ||
            threshold > 100
        ) {

            showAnalyticsMessage(
                result,
                "Threshold must be between 0 and 100.",
                "error"
            );

            return;

        }

        const selectedPrediction =
            hourlyPredictions.find(
                item => Number(item.id) === predictionId
            );

        if (!selectedPrediction) {

            showAnalyticsMessage(
                result,
                "Selected prediction was not found.",
                "error"
            );

            return;

        }

        // Backend requires matching prediction date and hour.

        if (
            String(selectedPrediction.prediction_date) !==
                String(latestActualDemandRecord.recorded_date) ||
            Number(selectedPrediction.hour) !==
                Number(latestActualDemandRecord.hour)
        ) {

            showAnalyticsMessage(
                result,
                "Date and hour do not match. Select a prediction with the same date and hour as the latest actual demand record.",
                "error"
            );

            return;

        }

        button.disabled = true;
        button.textContent = "Checking...";

        try {

            const data = await apiRequest(
                "/api/monitoring/detect-anomaly",
                {
                    method: "POST",

                    headers: {
                        "Content-Type": "application/json"
                    },

                    body: JSON.stringify({

                        prediction_id: predictionId,

                        actual_record_id:
                            latestActualDemandRecord.record_id,

                        threshold_percent: threshold

                    })

                }
            );

            const isAnomaly =
                String(data.anomaly_status).toLowerCase() === "anomaly";

            const statusClass =
                isAnomaly ? "anomaly" : "normal";

            result.className = "analytics-result " +
                (isAnomaly ? "warning" : "success");

            result.textContent =
                `Anomaly Detection Completed
Prediction ID: ${data.prediction_id}
Actual Record ID: ${data.actual_record_id}
Predicted Demand: ${formatNumber(data.predicted_demand)}
Actual Demand: ${formatNumber(data.actual_demand)}
Difference: ${formatNumber(data.difference)}
Deviation: ${formatNumber(data.difference_percent)}%
Threshold: ${formatNumber(data.threshold_percent)}%`;

            const status = document.createElement("div");

            status.className =
                `analytics-status ${statusClass}`;

            status.textContent = data.anomaly_status;

            result.appendChild(document.createElement("br"));
            result.appendChild(status);

        } catch (error) {

            showAnalyticsMessage(
                result,
                error.message,
                "error"
            );

        } finally {

            button.disabled = false;
            button.textContent = "Detect Anomaly";

        }

    });

    section.appendChild(form);
    section.appendChild(button);
    section.appendChild(result);

    updateAnomalyRecordInformation();

    if (hourlyPredictions.length === 0) {

        const note = document.createElement("p");

        note.className = "analytics-note";

        note.textContent =
            "No hourly predictions are available. Generate an hourly prediction on Page 2 first.";

        section.appendChild(note);

    }

    return section;

}



// =============================================
// ANALYTICS CHART HELPERS
// =============================================
const pedalpredictAnalyticsCharts = {};

function destroyAnalyticsCharts() {
    Object.values(pedalpredictAnalyticsCharts).forEach(chart => {
        if (chart && typeof chart.destroy === "function") chart.destroy();
    });
    Object.keys(pedalpredictAnalyticsCharts).forEach(key => delete pedalpredictAnalyticsCharts[key]);
}

function createAnalyticsChartCard(title, explanation, chartId, wide = false) {
    const card = document.createElement("section");
    card.className = `analytics-chart-card${wide ? " wide" : ""}`;
    card.innerHTML = `
        <div class="analytics-chart-heading"><h3>${title}</h3><p>${explanation}</p></div>
        <div class="analytics-chart-canvas"><canvas id="${chartId}" role="img" aria-label="${title}"></canvas></div>`;
    return card;
}

function showAnalyticsChartEmpty(canvasId, message) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const wrapper = canvas.parentElement;
    wrapper.className = "analytics-chart-empty";
    wrapper.textContent = message;
}

function renderAnalyticsChart(canvasId, config, emptyMessage = "No saved records are available for this graph yet.") {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    if (typeof Chart === "undefined") {
        showAnalyticsChartEmpty(canvasId, "Charts could not load. Check your internet connection and refresh the page.");
        return;
    }
    const hasData = (config.data.datasets || []).some(dataset => Array.isArray(dataset.data) && dataset.data.length);
    if (!hasData) { showAnalyticsChartEmpty(canvasId, emptyMessage); return; }
    const context = canvas.getContext("2d");
    pedalpredictAnalyticsCharts[canvasId] = new Chart(context, {
        ...config,
        options: {
            responsive: true, maintainAspectRatio: false,
            interaction: { mode: "index", intersect: false },
            plugins: {
                legend: { position: "bottom", labels: { usePointStyle: true, boxWidth: 8, color: "#637b98", padding: 16 } },
                tooltip: { enabled: true },
                ...(config.options?.plugins || {})
            },
            scales: config.type === "doughnut" ? undefined : {
                x: { ticks: { color: "#71849a" }, grid: { display: false }, ...(config.options?.scales?.x || {}) },
                y: { beginAtZero: true, ticks: { color: "#71849a" }, grid: { color: "rgba(113,132,154,0.14)" }, title: { display: true, text: "Bike rentals / predicted demand", color: "#637b98" }, ...(config.options?.scales?.y || {}) }
            },
            ...(config.options || {})
        }
    });
}

function arrangeAnalyticsChartsWithTables() {
    const pairs = [
        ["chartHourlyDemand", "Hourly Demand Analysis"],
        ["chartDailyDemand", "Daily Demand Analysis"],
        ["chartDemandCategories", "Demand-Category Distribution"]
    ];

    pairs.forEach(([chartId, sectionTitle]) => {
        const chartCanvas = document.getElementById(chartId);
        if (!chartCanvas) return;

        const chartCard = chartCanvas.closest(".analytics-chart-card");
        const section = Array.from(document.querySelectorAll("#analyticsContent .analytics-section"))
            .find(item => item.querySelector("h2")?.textContent === sectionTitle);
        if (!chartCard || !section) return;

        const table = section.querySelector(":scope > .analytics-table-wrapper");
        if (!table) return;

        const contentGrid = document.createElement("div");
        contentGrid.className = "analytics-section-data-grid";
        table.parentNode.insertBefore(contentGrid, table);
        contentGrid.appendChild(table);
        contentGrid.appendChild(chartCard);
    });

    const chartGrid = document.querySelector("#analyticsContent > .analytics-chart-grid");
    if (chartGrid && !chartGrid.children.length) chartGrid.remove();
    Object.values(pedalpredictAnalyticsCharts).forEach(chart => {
        if (chart && typeof chart.resize === "function") chart.resize();
    });
}


function addAnalyticsCharts(analyticsContent, datasets) {
    destroyAnalyticsCharts();
    const grid = document.createElement("div");
    grid.className = "analytics-chart-grid";
    const cards = [
        ["Hourly Bike Rental Demand", "See how predicted rentals change from midnight to 11 PM.", "chartHourlyDemand", false],
        ["Daily Bike Rental Demand", "Compare average predicted rentals across dates in your saved history.", "chartDailyDemand", false],
        ["Actual vs Predicted Bike Rentals", "Compare recorded rentals with predictions for the same date and hour.", "chartActualVsPredicted", true],
        ["Temperature and Bike Rental Demand", "Explore how recorded temperature relates to predicted rentals. Each dot is a saved prediction.", "chartWeatherImpact", false],
        ["Average Demand by Month", "Compare average predicted rentals for each month represented in your saved records.", "chartSeasonalDemand", false],
        ["Predictions by Demand Level", "See how many saved predictions were classified in each demand category.", "chartDemandCategories", false],
        ["Demand Checks: Normal vs Unusual", "Summary of completed anomaly checks. Unusual means the difference crossed your selected threshold.", "chartAnomalyChecks", false]
    ];
    cards.forEach(([title, description, id, wide]) => grid.appendChild(createAnalyticsChartCard(title, description, id, wide)));
    analyticsContent.appendChild(grid);

    const hourly = datasets.hourly.hourly_summary || [];
    renderAnalyticsChart("chartHourlyDemand", {
        type: "line", data: { labels: hourly.map(item => `${String(item.hour).padStart(2, "0")}:00`), datasets: [
            { label: "Average demand", data: hourly.map(item => item.average_demand), borderColor: "#2678c8", backgroundColor: "rgba(38,120,200,.12)", fill: true, tension: .3 },
            { label: "Maximum demand", data: hourly.map(item => item.maximum_demand), borderColor: "#62a7e8", borderDash: [5, 4], tension: .25 },
            { label: "Minimum demand", data: hourly.map(item => item.minimum_demand), borderColor: "#8aa7c5", borderDash: [3, 4], tension: .25 }
        ]}, options: { scales: { y: { title: { display: true, text: "Predicted bike rentals" } }, x: { title: { display: true, text: "Hour of day" } } } }
    }, "Generate hourly predictions to see the demand pattern here.");

    const daily = datasets.daily.daily_summary || [];
    renderAnalyticsChart("chartDailyDemand", {
        type: "line", data: { labels: daily.map(item => item.date), datasets: [
            { label: "Average demand", data: daily.map(item => item.average_demand), borderColor: "#2678c8", backgroundColor: "rgba(38,120,200,.12)", fill: true, tension: .25 },
            { label: "Maximum demand", data: daily.map(item => item.maximum_demand), borderColor: "#62a7e8", borderDash: [5, 4], tension: .2 }
        ]}, options: { scales: { y: { title: { display: true, text: "Predicted bike rentals" } }, x: { title: { display: true, text: "Prediction date" } } } }
    }, "Generate daily predictions on different dates to build this trend.");

    const comparisons = datasets.comparison.comparisons || [];
    renderAnalyticsChart("chartActualVsPredicted", {
        type: "line", data: { labels: comparisons.map(item => item.label), datasets: [
            { label: "Actual rentals", data: comparisons.map(item => item.actual_demand), borderColor: "#2678c8", backgroundColor: "rgba(38,120,200,.10)", tension: .25 },
            { label: "Predicted rentals", data: comparisons.map(item => item.predicted_demand), borderColor: "#17a58a", backgroundColor: "rgba(23,165,138,.10)", tension: .25 }
        ]}, options: { scales: { y: { title: { display: true, text: "Number of bike rentals" } }, x: { title: { display: true, text: "Date and hour" }, ticks: { maxRotation: 45, minRotation: 20 } } } }
    }, "No matching records yet. Record actual demand for the same date and hour as an hourly prediction to compare them.");

    const weather = datasets.weather.weather_data || [];
    renderAnalyticsChart("chartWeatherImpact", {
        type: "scatter", data: { datasets: [{ label: "Saved predictions", data: weather.map(item => ({ x: item.temperature, y: item.predicted_demand })), backgroundColor: "rgba(38,120,200,.65)" }] },
        options: { scales: { x: { title: { display: true, text: "Temperature (°C)" } }, y: { title: { display: true, text: "Predicted bike rentals" } } } }
    }, "No saved predictions with temperature information are available yet.");

    const seasonal = datasets.seasonal.seasonal_summary || [];
    renderAnalyticsChart("chartSeasonalDemand", {
        type: "bar", data: { labels: seasonal.map(item => item.month), datasets: [{ label: "Average predicted demand", data: seasonal.map(item => item.average_demand), backgroundColor: "rgba(38,120,200,.78)", borderRadius: 7 }] },
        options: { scales: { y: { title: { display: true, text: "Average predicted bike rentals" } }, x: { title: { display: true, text: "Month" } } } }
    }, "Seasonal insights will appear after predictions have been saved across months.");

    const categories = datasets.category.category_distribution || [];
    renderAnalyticsChart("chartDemandCategories", {
        type: "doughnut", data: { labels: categories.map(item => item.category || "Unclassified"), datasets: [{ label: "Predictions", data: categories.map(item => item.total_predictions), backgroundColor: ["#2678c8", "#62a7e8", "#17a58a", "#9bb4ce", "#526f91"], borderWidth: 2, borderColor: "#ffffff" }] },
        options: { cutout: "62%" }
    }, "Demand category distribution will appear after predictions are classified.");

    const anomalyRows = datasets.anomalies.anomaly_checks || [];
    const normalCount = anomalyRows.filter(item => String(item.anomaly_status).toLowerCase() === "normal").length;
    const unusualCount = anomalyRows.filter(item => String(item.anomaly_status).toLowerCase() !== "normal").length;
    renderAnalyticsChart("chartAnomalyChecks", {
        type: "bar", data: { labels: ["Normal checks", "Unusual demand checks"], datasets: [{ label: "Number of checks", data: [normalCount, unusualCount], backgroundColor: ["#2678c8", "#e08a42"], borderRadius: 8 }] },
        options: { plugins: { legend: { display: false } }, scales: { y: { title: { display: true, text: "Number of completed checks" } } } }
    }, "No anomaly checks have been completed yet. Use Anomaly Detection below to compare actual and predicted demand.");
}


// =============================================
// LOAD ANALYTICS DATA
// =============================================

async function loadAnalyticsData() {

    const analyticsPage =
        document.getElementById("analytics");

    const analyticsContent =
        document.getElementById("analyticsContent");

    destroyAnalyticsCharts();
    analyticsContent.innerHTML = "";

    const loading = document.createElement("p");

    loading.textContent = "Loading analytics data...";

    analyticsContent.appendChild(loading);

    try {

        const [
            hourlyData,
            dailyData,
            peakData,
            categoryData,
            historyData,
            comparisonData,
            weatherData,
            seasonalData,
            anomalyData

        ] = await Promise.all([

            apiRequest("/api/analytics/hourly"),

            apiRequest("/api/analytics/daily"),

            apiRequest("/api/analytics/peak-hours?top_n=5"),

            apiRequest("/api/analytics/category-distribution"),

            apiRequest("/api/history/?limit=100"),

            apiRequest("/api/analytics/actual-vs-predicted"),

            apiRequest("/api/analytics/weather-impact"),

            apiRequest("/api/analytics/seasonal"),

            apiRequest("/api/analytics/anomalies")

        ]);

        analyticsContent.innerHTML = "";

        const history = historyData.history || [];

        // =====================================
        // ANALYTICS SUMMARY CARDS
        // =====================================

        const hourlyCount = history.filter(item =>
            String(item.prediction_type).toLowerCase() === "hourly"
        ).length;

        const dailyCount = history.filter(item =>
            String(item.prediction_type).toLowerCase() === "daily"
        ).length;

        const validDemands = history
            .map(item => Number(item.predicted_demand))
            .filter(value => Number.isFinite(value));

        const highestDemand = validDemands.length
            ? Math.max(...validDemands)
            : null;

        const statsGrid = document.createElement("div");
        statsGrid.className = "analytics-stats-grid";

        const stats = [
            {
                icon: "▤",
                label: "Total Predictions",
                value: formatNumber(historyData.total_records ?? history.length),
                description: "Saved prediction records"
            },
            {
                icon: "◷",
                label: "Hourly Predictions",
                value: formatNumber(hourlyCount),
                description: "Hourly demand forecasts"
            },
            {
                icon: "▦",
                label: "Daily Predictions",
                value: formatNumber(dailyCount),
                description: "Daily demand forecasts"
            },
            {
                icon: "↗",
                label: "Highest Predicted Demand",
                value: highestDemand === null
                    ? "--"
                    : formatNumber(highestDemand),
                description: "Highest value in recent history"
            }
        ];

        stats.forEach(item => {

            const card = document.createElement("div");
            card.className = "analytics-stat-card";

            card.innerHTML = `
                <div class="analytics-stat-top">
                    <div class="analytics-stat-icon">${item.icon}</div>
                    <span class="analytics-stat-label">${item.label}</span>
                </div>
                <h2 class="analytics-stat-value">${item.value}</h2>
                <p class="analytics-stat-description">${item.description}</p>
            `;

            statsGrid.appendChild(card);

        });

        analyticsContent.appendChild(statsGrid);

        addAnalyticsCharts(analyticsContent, {
            hourly: hourlyData, daily: dailyData, peak: peakData,
            category: categoryData, comparison: comparisonData,
            weather: weatherData, seasonal: seasonalData, anomalies: anomalyData
        });

        // =====================================
        // HOURLY DEMAND ANALYSIS
        // =====================================

        const hourlySection = createAnalyticsSection(
            "Hourly Demand Analysis",
            "Average, maximum and minimum predicted demand grouped by hour."
        );

        const hourlyRows =
            (hourlyData.hourly_summary || []).map(item => [

                `${String(item.hour).padStart(2, "0")}:00`,

                formatNumber(item.average_demand),

                formatNumber(item.maximum_demand),

                formatNumber(item.minimum_demand)

            ]);

        hourlySection.appendChild(
            createAnalyticsTable(
                [
                    "Hour",
                    "Average Demand",
                    "Maximum Demand",
                    "Minimum Demand"
                ],
                hourlyRows.length
                    ? hourlyRows
                    : [["No records", "--", "--", "--"]]
            )
        );

        analyticsContent.appendChild(hourlySection);


        // =====================================
        // DAILY DEMAND ANALYSIS
        // =====================================

        const dailySection = createAnalyticsSection(
            "Daily Demand Analysis",
            "Daily demand summaries grouped by prediction date."
        );

        const dailyRows =
            (dailyData.daily_summary || []).map(item => [

                item.date,

                formatNumber(item.average_demand),

                formatNumber(item.maximum_demand),

                formatNumber(item.minimum_demand)

            ]);

        dailySection.appendChild(
            createAnalyticsTable(
                [
                    "Date",
                    "Average Demand",
                    "Maximum Demand",
                    "Minimum Demand"
                ],
                dailyRows.length
                    ? dailyRows
                    : [["No records", "--", "--", "--"]]
            )
        );

        analyticsContent.appendChild(dailySection);


        // =====================================
        // PEAK DEMAND HOURS
        // =====================================

        const peakSection = createAnalyticsSection(
            "Peak-Demand Hours",
            "Hours with the highest average predicted demand."
        );

        const peakRows =
            (peakData.peak_hours || []).map(item => [

                `${String(item.hour).padStart(2, "0")}:00`,

                formatNumber(item.average_demand)

            ]);

        peakSection.appendChild(
            createAnalyticsTable(
                ["Hour", "Average Predicted Demand"],
                peakRows.length
                    ? peakRows
                    : [["No records", "--"]]
            )
        );

        analyticsContent.appendChild(peakSection);


        // =====================================
        // DEMAND CATEGORY DISTRIBUTION
        // =====================================

        const categorySection = createAnalyticsSection(
            "Demand-Category Distribution",
            "Distribution of saved predictions across demand categories."
        );

        const categoryRows =
            (categoryData.category_distribution || []).map(item => [

                item.category,

                item.total_predictions

            ]);

        categorySection.appendChild(
            createAnalyticsTable(
                ["Demand Category", "Total Predictions"],
                categoryRows.length
                    ? categoryRows
                    : [["No records", "--"]]
            )
        );

        analyticsContent.appendChild(categorySection);


        // =====================================
        // PREDICTION HISTORY
        // =====================================

        const historySection = createAnalyticsSection(
            "Prediction History",
            "Recent prediction records retrieved from the MySQL database."
        );

        const historyRows = history.map(item => [

            item.id,

            item.prediction_type,

            item.prediction_date,

            item.hour === null || item.hour === undefined
                ? "Daily"
                : `${String(item.hour).padStart(2, "0")}:00`,

            formatNumber(item.predicted_demand),

            item.demand_category || "--"

        ]);

        historySection.appendChild(
            createAnalyticsTable(
                [
                    "ID",
                    "Type",
                    "Date",
                    "Hour",
                    "Predicted Demand",
                    "Category"
                ],
                historyRows.length
                    ? historyRows
                    : [["--", "No records", "--", "--", "--", "--"]],
                "analytics-history-scroll"
            )
        );

        analyticsContent.appendChild(historySection);


        // =====================================
        // ACTUAL DEMAND RECORDING
        // =====================================

        analyticsContent.appendChild(
            createActualDemandSection()
        );


        // =====================================
        // ANOMALY DETECTION
        // =====================================

        analyticsContent.appendChild(
            createAnomalyDetectionSection(history)
        );

        // Keep each summary table beside its related graph.
        arrangeAnalyticsChartsWithTables();

        console.log("Analytics & Monitoring loaded successfully.");

    } catch (error) {

        console.error("Analytics error:", error);

        analyticsContent.innerHTML = "";

        const errorSection = createAnalyticsSection(
            "Analytics Loading Error",
            "Unable to retrieve analytics information."
        );

        const message = document.createElement("p");

        message.className = "analytics-result error";
        message.textContent = error.message;

        errorSection.appendChild(message);

        analyticsContent.appendChild(errorSection);

    }

}


// =============================================
// 14. INITIAL PAGE SETUP
// =============================================

document.addEventListener("DOMContentLoaded", () => {
    showScreen(landingPage);
    console.log("Pedalpredict frontend initialized.");
});


// =========================================
// OVERVIEW - DEMAND TRENDS & RECENT HISTORY
// =========================================

async function loadOverviewExtraSections() {
    const chartContainer = document.getElementById("overviewTrendChart");
    const tableBody = document.getElementById("overviewRecentTable");

    if (!chartContainer || !tableBody) return;

    try {
        const data = await apiRequest("/api/history/?limit=100");
        const records = data.history || [];

        if (records.length === 0) {
            chartContainer.textContent = "No prediction records available yet.";
            tableBody.innerHTML =
                '<tr><td colspan="3">No prediction records available.</td></tr>';
            return;
        }

        // Read fields from the saved history records.
        function getRecordType(record) {
            return String(
                record.prediction_type || record.type || "Prediction"
            ).toLowerCase();
        }

        function getRecordDate(record) {
            return record.prediction_date || record.date || "";
        }

        function getRecordDemand(record) {
            return Number(record.predicted_demand);
        }

        // RECENT PREDICTIONS TABLE
        tableBody.innerHTML = "";

        records.slice(0, 5).forEach(record => {
            const row = document.createElement("tr");

            const type = getRecordType(record);
            const date = getRecordDate(record);
            const demand = getRecordDemand(record);

            const typeCell = document.createElement("td");
            typeCell.textContent = type;

            const dateCell = document.createElement("td");
            dateCell.textContent = date || "—";

            const demandCell = document.createElement("td");
            demandCell.textContent = Number.isFinite(demand)
                ? demand.toLocaleString("en-US", {
                    maximumFractionDigits: 2
                })
                : "—";

            row.append(typeCell, dateCell, demandCell);
            tableBody.appendChild(row);
        });

        // DEMAND TRENDS CHART
        // Show hourly records only so daily totals do not distort
        // the hourly demand scale.
        const hourlyRecords = records
            .filter(record =>
                getRecordType(record).includes("hourly") &&
                Number.isFinite(getRecordDemand(record))
            )
            .slice(0, 8)
            .reverse();

        chartContainer.innerHTML = "";

        if (hourlyRecords.length === 0) {
            chartContainer.textContent =
                "No hourly prediction records available for the chart.";
            return;
        }

        const maximumDemand = Math.max(
            ...hourlyRecords.map(getRecordDemand),
            1
        );

        const chartList = document.createElement("div");
        chartList.className = "overview-chart-list";

        hourlyRecords.forEach(record => {
            const demand = getRecordDemand(record);
            const hour = record.hour;

            const hourLabel =
                hour !== undefined && hour !== null
                    ? `${String(hour).padStart(2, "0")}:00`
                    : getRecordDate(record);

            const row = document.createElement("div");
            row.className = "overview-chart-row";

            const labels = document.createElement("div");
            labels.className = "overview-chart-labels";

            const label = document.createElement("span");
            label.textContent = hourLabel;

            const value = document.createElement("strong");
            value.textContent = demand.toLocaleString("en-US", {
                maximumFractionDigits: 2
            });

            labels.append(label, value);

            const track = document.createElement("div");
            track.className = "overview-chart-track";

            const fill = document.createElement("div");
            fill.className = "overview-chart-fill";
            fill.style.width =
                `${Math.max((demand / maximumDemand) * 100, 1)}%`;

            track.appendChild(fill);
            row.append(labels, track);
            chartList.appendChild(row);
        });

        chartContainer.appendChild(chartList);

    } catch (error) {
        console.error("Overview extra sections error:", error);

        chartContainer.textContent =
            "Unable to load demand trends. Please try again.";

        tableBody.innerHTML =
            '<tr><td colspan="3">Unable to load prediction history.</td></tr>';
    }
}


/* =====================================
   CAPACITY PLANNING API
===================================== */

const capacityButton = document.getElementById(
    "capacityCalculateButton"
);

if (capacityButton) {
    capacityButton.addEventListener("click", async () => {
        const demandInput = document.getElementById("capacityDemand");
        const bufferInput = document.getElementById("capacityBuffer");
        const resultBox = document.getElementById("capacityResult");

        const demand = Number(demandInput.value);
        const buffer = Number(bufferInput.value);

        if (demandInput.value.trim() === "" ||
            !Number.isFinite(demand) || demand < 0) {
            resultBox.textContent = "Enter a valid non-negative predicted demand.";
            return;
        }

        if (bufferInput.value.trim() === "" ||
            !Number.isFinite(buffer) || buffer < 0 || buffer > 100) {
            resultBox.textContent = "Enter a safety buffer between 0 and 100%.";
            return;
        }

        capacityButton.disabled = true;
        capacityButton.textContent = "Calculating...";

        try {
            const data = await apiRequest("/api/capacity/recommend", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    predicted_demand: demand,
                    safety_buffer_percent: buffer
                })
            });

            const capacity = data.capacity;

            resultBox.innerHTML = `
                <p>Recommended Capacity</p>
                <h3>${Number(capacity.recommended_capacity).toLocaleString("en-US")}</h3>
                <p>Predicted demand: ${Number(capacity.predicted_demand).toLocaleString("en-US")}</p>
                <p>Safety buffer: ${capacity.safety_buffer_percent}%</p>
                <p>Additional buffer: ${Number(capacity.buffer_amount).toLocaleString("en-US")}</p>
            `;

        } catch (error) {
            console.error("Capacity planning error:", error);
            resultBox.textContent = error.message ||
                "Unable to calculate recommended capacity.";
        } finally {
            capacityButton.disabled = false;
            capacityButton.textContent = "Calculate Recommended Capacity";
        }
    });
}


/* =====================================
   WHAT-IF SIMULATION API
===================================== */

// Populate hour options

const whatIfHour = document.getElementById("whatIfHour");

if (whatIfHour) {
    for (let hour = 0; hour < 24; hour++) {
        const option = document.createElement("option");

        option.value = hour;
        option.textContent =
            `${String(hour).padStart(2, "0")}:00`;

        whatIfHour.appendChild(option);
    }
}


// Set default simulation date

const whatIfDate = document.getElementById("whatIfDate");

if (whatIfDate) {
    whatIfDate.value = getLocalDateString();
}


// Run simulation

const whatIfRunButton =
    document.getElementById("whatIfRunButton");

if (whatIfRunButton) {

    whatIfRunButton.addEventListener("click", async () => {

        const resultBox =
            document.getElementById("whatIfResult");

        // Read input values

        const date = whatIfDate.value;

        const hour = Number(whatIfHour.value);

        const workingday =
            document.getElementById("whatIfWorkingday").value === "true";

        const temperature =
            document.getElementById("whatIfTemperature").value;

        const humidity =
            document.getElementById("whatIfHumidity").value;

        const windSpeed =
            document.getElementById("whatIfWindSpeed").value;

        const weatherSituation =
            document.getElementById("whatIfWeatherSituation").value;


        // Validate inputs

        if (!date || whatIfHour.value === "") {
            resultBox.textContent =
                "Please select a prediction date and hour.";
            return;
        }

        if (
            temperature.trim() === "" ||
            humidity.trim() === "" ||
            windSpeed.trim() === "" ||
            weatherSituation === ""
        ) {
            resultBox.textContent =
                "Please complete all scenario weather fields.";
            return;
        }

        const temperatureValue = Number(temperature);
        const humidityValue = Number(humidity);
        const windSpeedValue = Number(windSpeed);
        const situationValue = Number(weatherSituation);

        if (
            !Number.isFinite(temperatureValue) ||
            temperatureValue < -50 ||
            temperatureValue > 60
        ) {
            resultBox.textContent =
                "Temperature must be between -50°C and 60°C.";
            return;
        }

        if (
            !Number.isFinite(humidityValue) ||
            humidityValue < 0 ||
            humidityValue > 100
        ) {
            resultBox.textContent =
                "Humidity must be between 0 and 100%.";
            return;
        }

        if (
            !Number.isFinite(windSpeedValue) ||
            windSpeedValue < 0
        ) {
            resultBox.textContent =
                "Wind speed cannot be negative.";
            return;
        }

        if (
            !Number.isInteger(situationValue) ||
            situationValue < 1 ||
            situationValue > 4
        ) {
            resultBox.textContent =
                "Select a valid weather situation.";
            return;
        }


        // Prepare actual backend request

        const requestBody = {
            prediction_date: date,
            hour: hour,
            workingday: workingday,
            temperature: temperatureValue,
            humidity: humidityValue,
            wind_speed: windSpeedValue,
            weather_situation: situationValue
        };


        whatIfRunButton.disabled = true;

        whatIfRunButton.textContent = "Running Simulation...";

        resultBox.textContent =
            "Comparing original and simulated demand...";


        try {

            const data = await apiRequest(
                "/api/whatif/simulate",
                {
                    method: "POST",

                    headers: {
                        "Content-Type": "application/json"
                    },

                    body: JSON.stringify(requestBody)
                }
            );


            // Read actual backend response

            const originalDemand =
                Number(data.original_demand);

            const simulatedDemand =
                Number(data.simulation.predicted_demand);

            const difference =
                Number(data.demand_difference);

            const category =
                data.simulation.demand_category || "Not available";

            if (
                !Number.isFinite(originalDemand) ||
                !Number.isFinite(simulatedDemand) ||
                !Number.isFinite(difference)
            ) {
                throw new Error(
                    "The server returned incomplete simulation results."
                );
            }


            // Display results safely

            resultBox.innerHTML = "";

            const heading = document.createElement("h3");
            heading.textContent = "Simulation Completed";

            const message = document.createElement("p");
            message.textContent = data.message;

            const grid = document.createElement("div");
            grid.className = "whatif-comparison-grid";


            function createResultCard(label, value) {

                const card = document.createElement("div");
                card.className = "whatif-comparison-card";

                const title = document.createElement("p");
                title.textContent = label;

                const result = document.createElement("h3");
                result.textContent = value;

                card.append(title, result);

                return card;
            }


            grid.appendChild(
                createResultCard(
                    "Original Demand",
                    formatNumber(originalDemand)
                )
            );

            grid.appendChild(
                createResultCard(
                    "Simulated Demand",
                    formatNumber(simulatedDemand)
                )
            );

            grid.appendChild(
                createResultCard(
                    "Demand Difference",
                    `${difference > 0 ? "+" : ""}${formatNumber(difference)}`
                )
            );

            const categoryInfo = document.createElement("p");
            categoryInfo.textContent =
                `Simulated Demand Category: ${category}`;

            const simulationInfo = document.createElement("p");
            simulationInfo.textContent =
                `Simulation ID: ${data.simulation_id}`;

            resultBox.append(
                heading,
                message,
                grid,
                categoryInfo,
                simulationInfo
            );


            console.log("What-if simulation:", data);

        } catch (error) {

            console.error("What-if simulation error:", error);

            resultBox.textContent =
                error.message ||
                "Unable to complete What-if Simulation.";

        } finally {

            whatIfRunButton.disabled = false;

            whatIfRunButton.textContent =
                "Run What-if Simulation";

        }

    });

}



import requests
import time

from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo


# Open-Meteo Forecast API
WEATHER_API_URL = "https://api.open-meteo.com/v1/forecast"

# Open-Meteo Historical Weather API
HISTORICAL_API_URL = "https://archive-api.open-meteo.com/v1/archive"

# Washington, D.C. timezone
WEATHER_TIMEZONE = "America/New_York"

# Washington, D.C. coordinates
LATITUDE = 38.9072
LONGITUDE = -77.0369

# Weather cache: 30 minutes
WEATHER_CACHE = {}
CACHE_DURATION = 1800


def convert_weather_code(weather_code):
    """
    Convert Open-Meteo WMO weather codes
    into UCI Bike Sharing weather categories.
    """

    if weather_code in [0, 1]:
        return 1

    elif weather_code in [2, 3, 45, 48]:
        return 2

    elif weather_code in [65, 67, 75, 82, 86, 95, 96, 99]:
        return 4

    elif weather_code in [
        51, 53, 55, 56, 57, 61, 63,
        66, 68, 69, 71, 73, 77, 80, 81, 85
    ]:
        return 3

    return 2


def get_hourly_weather(selected_date: date):
    """
    Retrieve hourly weather data for Washington, D.C.

    Uses:
    - Forecast API for today and future dates.
    - Forecast API past_days for recent historical dates.
    - Historical API for older dates.

    Weather results are cached for 30 minutes.
    """

    # Check whether cached weather is available
    cache_key = selected_date.isoformat()
    current_time = time.monotonic()

    if cache_key in WEATHER_CACHE:
        cached_records, cached_time = WEATHER_CACHE[cache_key]

        if current_time - cached_time < CACHE_DURATION:
            print("Using cached weather data.")
            return cached_records

    today = datetime.now(
        ZoneInfo(WEATHER_TIMEZONE)
    ).date()

    # Select the correct API based on the requested date.
    if selected_date < today - timedelta(days=92):
        api_url = HISTORICAL_API_URL

        params = {
            "latitude": LATITUDE,
            "longitude": LONGITUDE,
            "start_date": selected_date.isoformat(),
            "end_date": selected_date.isoformat(),
            "hourly": (
                "temperature_2m,"
                "relative_humidity_2m,"
                "wind_speed_10m,"
                "weather_code"
            ),
            "timezone": WEATHER_TIMEZONE
        }

        weather_source = "Historical Weather API"

    else:
        api_url = WEATHER_API_URL

        params = {
            "latitude": LATITUDE,
            "longitude": LONGITUDE,
            "hourly": (
                "temperature_2m,"
                "relative_humidity_2m,"
                "wind_speed_10m,"
                "weather_code"
            ),
            "timezone": WEATHER_TIMEZONE,
            "forecast_days": 16,
            "past_days": 92
        }

        weather_source = "Forecast API"

    try:
        response = requests.get(
            api_url,
            params=params,
            timeout=30
        )

        response.raise_for_status()

        data = response.json()

        if "hourly" not in data:
            raise ValueError(
                "Hourly weather data is unavailable."
            )

        hourly = data["hourly"]
        weather_records = []

        for index, timestamp in enumerate(hourly["time"]):

            if timestamp.startswith(selected_date.isoformat()):

                weather_code = hourly["weather_code"][index]

                weather_records.append({
                    "time": timestamp,
                    "hour": int(timestamp[11:13]),
                    "temperature_c": hourly["temperature_2m"][index],
                    "humidity_pct": hourly["relative_humidity_2m"][index],
                    "wind_speed_kmh": hourly["wind_speed_10m"][index],
                    "weather_code": weather_code,
                    "weather_situation": convert_weather_code(
                        weather_code
                    ),
                    "weather_source": weather_source
                })

        if not weather_records:
            raise ValueError(
                f"No hourly weather data available for {selected_date}. "
                "Try manual weather input."
            )

        # Save successful result in cache
        WEATHER_CACHE[cache_key] = (
            weather_records,
            time.monotonic()
        )

        print("Weather data retrieved and cached.")

        return weather_records

    except requests.RequestException as error:
        raise ConnectionError(
            f"Unable to retrieve weather data: {error}"
        ) from error


def get_manual_weather(
    temperature_c,
    humidity_pct,
    wind_speed_kmh,
    weather_situation
):
    """
    Create a weather record using manually entered values.
    """

    if not 0 <= humidity_pct <= 100:
        raise ValueError("Humidity must be between 0 and 100.")

    if wind_speed_kmh < 0:
        raise ValueError("Wind speed cannot be negative.")

    if not -50 <= temperature_c <= 60:
        raise ValueError("Temperature must be between -50 and 60°C.")

    if weather_situation not in [1, 2, 3, 4]:
        raise ValueError(
            "Weather situation must be between 1 and 4."
        )

    return {
        "temperature_c": float(temperature_c),
        "humidity_pct": float(humidity_pct),
        "wind_speed_kmh": float(wind_speed_kmh),
        "weather_situation": int(weather_situation)
    }

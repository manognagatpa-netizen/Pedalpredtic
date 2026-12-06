import requests

from datetime import date


# Open-Meteo API
WEATHER_API_URL = "https://api.open-meteo.com/v1/forecast"

# Washington, D.C. coordinates
LATITUDE = 38.9072
LONGITUDE = -77.0369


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
    """

    params = {
        "latitude": LATITUDE,
        "longitude": LONGITUDE,
        "hourly": (
            "temperature_2m,"
            "relative_humidity_2m,"
            "wind_speed_10m,"
            "weather_code"
        ),
        "timezone": "America/New_York",
        "forecast_days": 16
    }

    try:
        response = requests.get(
            WEATHER_API_URL,
            params=params,
            timeout=20
        )

        response.raise_for_status()

        data = response.json()

        if "hourly" not in data:
            raise ValueError("Hourly weather data is unavailable.")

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
                    )
                })

        if not weather_records:
            raise ValueError(
                f"No weather forecast available for {selected_date}."
            )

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

    # Validate humidity
    if not 0 <= humidity_pct <= 100:
        raise ValueError("Humidity must be between 0 and 100.")

    # Validate wind speed
    if wind_speed_kmh < 0:
        raise ValueError("Wind speed cannot be negative.")

    # Validate temperature
    if not -50 <= temperature_c <= 60:
        raise ValueError("Temperature must be between -50 and 60°C.")

    # Validate weather category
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

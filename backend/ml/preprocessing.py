import numpy as np
import pandas as pd

from datetime import date


def get_season(month):
    """Convert month into the UCI Bike Sharing season category."""

    if month in [3, 4, 5]:
        return 1
    elif month in [6, 7, 8]:
        return 2
    elif month in [9, 10, 11]:
        return 3
    else:
        return 4


def build_model_input(
    selected_date: date,
    hour: int,
    temperature_c: float,
    humidity_pct: float,
    wind_speed_kmh: float,
    weather_situation: int,
    workingday: bool,
    features: list
):
    """
    Convert user inputs into the exact 22 features
    required by the trained Random Forest model.
    """

    # Extract date information
    year = selected_date.year
    month = selected_date.month

    # UCI dataset: Sunday = 0, Monday = 1, ..., Saturday = 6
    weekday = (selected_date.weekday() + 1) % 7

    # Preserve the notebook's year encoding
    yr = int(year >= 2012)

    # Convert weather values into the dataset's scale
    temp = temperature_c / 41.0
    hum = humidity_pct / 100.0
    windspeed = wind_speed_kmh / 67.0

    # Cyclical time features
    hr_sin = np.sin(2 * np.pi * hour / 24)
    hr_cos = np.cos(2 * np.pi * hour / 24)

    mnth_sin = np.sin(2 * np.pi * month / 12)
    mnth_cos = np.cos(2 * np.pi * month / 12)

    # Rush-hour indicator
    rush_hour = int(hour in [7, 8, 9, 16, 17, 18, 19])

    # Initialize all model features with zero
    row = {feature: 0 for feature in features}

    # Fill numerical and date features
    row.update({
        "yr": yr,
        "mnth": month,
        "hr": hour,
        "holiday": 0,
        "weekday": weekday,
        "workingday": int(workingday),
        "temp": temp,
        "hum": hum,
        "windspeed": windspeed,
        "hr_sin": hr_sin,
        "hr_cos": hr_cos,
        "mnth_sin": mnth_sin,
        "mnth_cos": mnth_cos,
        "rush_hour": rush_hour
    })

    # Weather one-hot encoding
    if weather_situation not in [1, 2, 3, 4]:
        raise ValueError("Weather situation must be between 1 and 4.")

    row[f"wx_{weather_situation}"] = 1

    # Season one-hot encoding
    season = get_season(month)
    row[f"ssn_{season}"] = 1

    # Return features in the original training order
    model_input = pd.DataFrame([row], columns=features)

    return model_input

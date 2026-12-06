from backend.ml.model_loader import load_models
from backend.ml.preprocessing import build_model_input
import pandas as pd
from backend.services.weather_service import get_hourly_weather
from backend.services.weather_service import get_manual_weather

def predict_hourly_demand(
    selected_date,
    hour,
    temperature_c,
    humidity_pct,
    wind_speed_kmh,
    weather_situation,
    workingday
):
    """Predict bicycle demand for one selected hour."""

    models = load_models()

    # Prepare the 22 Random Forest features
    model_input = build_model_input(
        selected_date=selected_date,
        hour=hour,
        temperature_c=temperature_c,
        humidity_pct=humidity_pct,
        wind_speed_kmh=wind_speed_kmh,
        weather_situation=weather_situation,
        workingday=workingday,
        features=models["features"]
    )

    # Predict demand
    prediction = models["random_forest"].predict(model_input)[0]
    predicted_demand = max(0, float(prediction))

    # Prepare the four K-Means features
    cluster_input = pd.DataFrame([{
    "avg_cnt": predicted_demand,
    "avg_temp": temperature_c / 41.0,
    "avg_hum": humidity_pct / 100.0,
    "hr": hour
    }], columns=models["clustering_features"])

    # Apply the original saved scaler
    scaled_input = models["clustering_scaler"].transform(
        cluster_input
    )

    # Predict cluster
    cluster_id = int(
        models["clustering"].predict(scaled_input)[0]
    )

    # Convert cluster ID into demand category
    demand_category = models["cluster_labels"][cluster_id]

    return {
        "prediction_date": selected_date.isoformat(),
        "hour": hour,
        "predicted_demand": round(predicted_demand, 2),
        "demand_category": demand_category,
        "workingday": workingday
    }

    
def predict_daily_demand(
    selected_date,
    workingday
):
    """
    Predict daily bicycle demand using hourly weather data.
    """

    # Retrieve all hourly weather records
    weather_records = get_hourly_weather(selected_date)

    hourly_predictions = []

    # Generate a prediction for each hour
    for weather in weather_records:

        result = predict_hourly_demand(
            selected_date=selected_date,
            hour=weather["hour"],
            temperature_c=weather["temperature_c"],
            humidity_pct=weather["humidity_pct"],
            wind_speed_kmh=weather["wind_speed_kmh"],
            weather_situation=weather["weather_situation"],
            workingday=workingday
        )

        hourly_predictions.append({
            "hour": weather["hour"],
            "temperature_c": weather["temperature_c"],
            "humidity_pct": weather["humidity_pct"],
            "wind_speed_kmh": weather["wind_speed_kmh"],
            "weather_situation": weather["weather_situation"],
            "predicted_demand": result["predicted_demand"],
            "demand_category": result["demand_category"],
            "weather_source": weather["weather_source"]
        })

    # Calculate total daily demand
    total_daily_demand = sum(
        item["predicted_demand"]
        for item in hourly_predictions
    )

    return {
        "prediction_date": selected_date.isoformat(),
        "total_daily_demand": round(total_daily_demand, 2),
        "workingday": workingday,
        "hourly_predictions": hourly_predictions
    }


def predict_daily_demand_manual(
    selected_date,
    temperature_c,
    humidity_pct,
    wind_speed_kmh,
    weather_situation,
    workingday
):
    """
    Predict daily demand using manually entered weather.
    """

    # Validate and prepare manual weather
    weather = get_manual_weather(
        temperature_c=temperature_c,
        humidity_pct=humidity_pct,
        wind_speed_kmh=wind_speed_kmh,
        weather_situation=weather_situation
    )

    hourly_predictions = []

    # Predict all 24 hours using the supplied weather
    for hour in range(24):

        result = predict_hourly_demand(
            selected_date=selected_date,
            hour=hour,
            temperature_c=weather["temperature_c"],
            humidity_pct=weather["humidity_pct"],
            wind_speed_kmh=weather["wind_speed_kmh"],
            weather_situation=weather["weather_situation"],
            workingday=workingday
        )

        hourly_predictions.append({
            "hour": hour,
            "predicted_demand": result["predicted_demand"],
            "demand_category": result["demand_category"]
        })

    total_daily_demand = sum(
        item["predicted_demand"]
        for item in hourly_predictions
    )

    return {
        "prediction_date": selected_date.isoformat(),
        "total_daily_demand": round(total_daily_demand, 2),
        "weather_source": "manual",
        "workingday": workingday,
        "hourly_predictions": hourly_predictions
    }

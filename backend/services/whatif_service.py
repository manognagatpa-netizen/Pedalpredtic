from datetime import date

from backend.ml.predictor import predict_hourly_demand
from backend.database.models import WhatIfSimulation

def run_whatif_simulation(
    selected_date: date,
    hour: int,
    workingday: bool,
    temperature_c: float,
    humidity_pct: float,
    wind_speed_kmh: float,
    weather_situation: int
):
    result = predict_hourly_demand(
        selected_date=selected_date,
        hour=hour,
        temperature_c=temperature_c,
        humidity_pct=humidity_pct,
        wind_speed_kmh=wind_speed_kmh,
        weather_situation=weather_situation,
        workingday=workingday
    )

    return {
        "prediction_date": selected_date.isoformat(),
        "hour": hour,
        "workingday": workingday,
        "scenario_weather": {
            "temperature_c": temperature_c,
            "humidity_pct": humidity_pct,
            "wind_speed_kmh": wind_speed_kmh,
            "weather_situation": weather_situation
        },
        "predicted_demand": result["predicted_demand"],
        "demand_category": result["demand_category"]
    }


def save_whatif_simulation(db, simulation_data, original_demand):
    simulated_demand = simulation_data["predicted_demand"]

    record = WhatIfSimulation(
        simulation_date=date.fromisoformat(
            simulation_data["prediction_date"]
        ),
        hour=simulation_data["hour"],
        workingday=simulation_data.get("workingday", True),
        temperature=simulation_data["scenario_weather"]["temperature_c"],
        humidity=simulation_data["scenario_weather"]["humidity_pct"],
        wind_speed=simulation_data["scenario_weather"]["wind_speed_kmh"],
        original_demand=original_demand,
        simulated_demand=simulated_demand,
        demand_difference=round(
            simulated_demand - original_demand, 2
        )
    )

    db.add(record)
    db.commit()
    db.refresh(record)

    return record

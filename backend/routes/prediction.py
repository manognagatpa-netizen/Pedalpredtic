from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from backend.database.connection import get_db
from backend.database.schemas import (
    HourlyPredictionRequest,
    DailyPredictionRequest
)

from backend.ml.predictor import (
    predict_hourly_demand,
    predict_daily_demand,
    predict_daily_demand_manual
)

from backend.services.weather_service import (
    get_hourly_weather,
    get_manual_weather
)

from backend.services.history_service import save_prediction_record


router = APIRouter(
    prefix="/api/prediction",
    tags=["Prediction"]
)


MODEL_NAME = "Random Forest Regressor"


def validate_manual_weather(request):
    """Check that all four manual weather values are provided."""

    required_fields = [
        request.temperature,
        request.humidity,
        request.wind_speed,
        request.weather_situation
    ]

    if any(value is None for value in required_fields):
        raise HTTPException(
            status_code=422,
            detail="Manual weather requires temperature, humidity, wind speed and weather situation."
        )

    try:
        return get_manual_weather(
            temperature_c=request.temperature,
            humidity_pct=request.humidity,
            wind_speed_kmh=request.wind_speed,
            weather_situation=request.weather_situation
        )
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error))
# =========================================
# HOURLY PREDICTION API
# =========================================

@router.post("/hourly")
def hourly_prediction(
    request: HourlyPredictionRequest,
    db: Session = Depends(get_db)
):
    try:
        # Option 1: Automatically retrieve weather
        if request.weather_source == "automatic":

            weather_records = get_hourly_weather(
                request.prediction_date
            )

            selected_weather = next(
                (
                    record for record in weather_records
                    if record["hour"] == request.hour
                ),
                None
            )

            if selected_weather is None:
                raise HTTPException(
                    status_code=400,
                    detail="Weather data is unavailable for the selected hour. Please use manual weather."
                )

            weather = {
                "temperature_c": selected_weather["temperature_c"],
                "humidity_pct": selected_weather["humidity_pct"],
                "wind_speed_kmh": selected_weather["wind_speed_kmh"],
                "weather_situation": selected_weather["weather_situation"]
            }

            actual_weather_source = selected_weather["weather_source"]

        # Option 2: Use manually entered weather
        else:
            weather = validate_manual_weather(request)
            actual_weather_source = "Manual"
        # Generate prediction
        result = predict_hourly_demand(
            selected_date=request.prediction_date,
            hour=request.hour,
            temperature_c=weather["temperature_c"],
            humidity_pct=weather["humidity_pct"],
            wind_speed_kmh=weather["wind_speed_kmh"],
            weather_situation=weather["weather_situation"],
            workingday=request.workingday
        )

        # Save prediction in MySQL
        record = save_prediction_record(
            db=db,
            prediction_type="hourly",
            prediction_date=request.prediction_date,
            hour=request.hour,
            workingday=request.workingday,
            temperature=weather["temperature_c"],
            humidity=weather["humidity_pct"],
            wind_speed=weather["wind_speed_kmh"],
            predicted_demand=result["predicted_demand"],
            demand_category=result["demand_category"],
            model_name=MODEL_NAME
        )

        return {
            "message": "Hourly prediction completed successfully.",
            "prediction_id": record.id,
            "prediction": result,
            "weather": weather,
            "weather_source": actual_weather_source
        }

    except HTTPException:
        raise

    except (ConnectionError, ValueError) as error:
        raise HTTPException(
            status_code=400,
            detail=str(error)
        )

    except Exception as error:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail=f"Hourly prediction failed: {str(error)}"
        )



# =========================================
# DAILY PREDICTION API
# =========================================

@router.post("/daily")
def daily_prediction(
    request: DailyPredictionRequest,
    db: Session = Depends(get_db)
):
    try:
        # Option 1: Automatically retrieve hourly weather
        if request.weather_source == "automatic":

            result = predict_daily_demand(
                selected_date=request.prediction_date,
                workingday=request.workingday
            )

            actual_weather_source = result["hourly_predictions"][0]["weather_source"]

        # Option 2: Use manually entered weather
        else:
            weather = validate_manual_weather(request)

            result = predict_daily_demand_manual(
                selected_date=request.prediction_date,
                temperature_c=weather["temperature_c"],
                humidity_pct=weather["humidity_pct"],
                wind_speed_kmh=weather["wind_speed_kmh"],
                weather_situation=weather["weather_situation"],
                workingday=request.workingday
            )

            actual_weather_source = "Manual"

        # Save daily prediction in MySQL
        record = save_prediction_record(
            db=db,
            prediction_type="daily",
            prediction_date=request.prediction_date,
            workingday=request.workingday,
            predicted_demand=result["total_daily_demand"],
            model_name=MODEL_NAME
        )

        return {
            "message": "Daily prediction completed successfully.",
            "prediction_id": record.id,
            "prediction": result,
            "weather_source": actual_weather_source
        }

    except HTTPException:
        raise

    except (ConnectionError, ValueError) as error:
        raise HTTPException(
            status_code=400,
            detail=str(error)
        )

    except Exception as error:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail=f"Daily prediction failed: {str(error)}"
        )

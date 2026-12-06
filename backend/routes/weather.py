from datetime import date

from fastapi import APIRouter, HTTPException, Query

from backend.services.weather_service import get_hourly_weather

router = APIRouter(
    prefix="/api/weather",
    tags=["Weather"]
)


@router.get("/hourly")
def get_weather_for_date(
    selected_date: date = Query(...)
):
    try:
        weather_records = get_hourly_weather(selected_date)

        return {
            "selected_date": selected_date.isoformat(),
            "total_hours": len(weather_records),
            "weather_source": "Open-Meteo",
            "weather_records": weather_records
        }

    except (ValueError, ConnectionError) as error:
        raise HTTPException(
            status_code=503,
            detail=str(error)
        )

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"Unable to retrieve weather information: {error}"
        )

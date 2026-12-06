from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from backend.database.connection import get_db

from backend.services.analytics_service import (
    get_hourly_demand_summary,
    get_daily_demand_summary,
    get_peak_demand_hours,
    get_demand_category_distribution,
    get_actual_vs_predicted,
    get_weather_impact_data,
    get_seasonal_demand_data,
    get_anomaly_summary
)

router = APIRouter(
    prefix="/api/analytics",
    tags=["Demand Analytics"]
)


@router.get("/hourly")
def hourly_analytics(db: Session = Depends(get_db)):
    try:
        results = get_hourly_demand_summary(db)

        return {
            "total_hours": len(results),
            "hourly_summary": results
        }

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"Unable to retrieve hourly analytics: {error}"
        )


@router.get("/daily")
def daily_analytics(db: Session = Depends(get_db)):
    try:
        results = get_daily_demand_summary(db)

        return {
            "total_days": len(results),
            "daily_summary": results
        }

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"Unable to retrieve daily analytics: {error}"
        )


@router.get("/peak-hours")
def peak_demand_hours(
    top_n: int = Query(default=5, ge=1, le=24),
    db: Session = Depends(get_db)
):
    try:
        results = get_peak_demand_hours(db, top_n)

        return {
            "total_peak_hours": len(results),
            "peak_hours": results
        }

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"Unable to retrieve peak hours: {error}"
        )


@router.get("/category-distribution")
def demand_category_distribution(db: Session = Depends(get_db)):
    try:
        results = get_demand_category_distribution(db)

        return {
            "total_categories": len(results),
            "category_distribution": results
        }

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"Unable to retrieve category distribution: {error}"
        )

@router.get("/actual-vs-predicted")
def actual_vs_predicted_analytics(db: Session = Depends(get_db)):
    try:
        results = get_actual_vs_predicted(db)
        return {"total_matches": len(results), "comparisons": results}
    except Exception as error:
        raise HTTPException(status_code=500, detail=f"Unable to retrieve actual vs predicted data: {error}")


@router.get("/weather-impact")
def weather_impact_analytics(db: Session = Depends(get_db)):
    try:
        results = get_weather_impact_data(db)
        return {"total_records": len(results), "weather_data": results}
    except Exception as error:
        raise HTTPException(status_code=500, detail=f"Unable to retrieve weather impact data: {error}")


@router.get("/seasonal")
def seasonal_analytics(db: Session = Depends(get_db)):
    try:
        results = get_seasonal_demand_data(db)
        return {"total_months": len(results), "seasonal_summary": results}
    except Exception as error:
        raise HTTPException(status_code=500, detail=f"Unable to retrieve seasonal data: {error}")


@router.get("/anomalies")
def anomaly_analytics(db: Session = Depends(get_db)):
    try:
        results = get_anomaly_summary(db)
        return {"total_checks": len(results), "anomaly_checks": results}
    except Exception as error:
        raise HTTPException(status_code=500, detail=f"Unable to retrieve anomaly data: {error}")

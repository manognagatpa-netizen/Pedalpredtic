from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from backend.database.connection import get_db
from backend.database.schemas import WhatIfRequest
from backend.database.models import PredictionHistory

from backend.services.whatif_service import (
    run_whatif_simulation,
    save_whatif_simulation
)

router = APIRouter(
    prefix="/api/whatif",
    tags=["What-If Simulation"]
)


@router.post("/simulate")
def simulate_demand(
    request: WhatIfRequest,
    db: Session = Depends(get_db)
):
    try:
        # Find the latest baseline hourly prediction
        original_record = (
            db.query(PredictionHistory)
            .filter(
                PredictionHistory.prediction_type == "hourly",
                PredictionHistory.prediction_date == request.prediction_date,
                PredictionHistory.hour == request.hour
            )
            .order_by(PredictionHistory.created_at.desc())
            .first()
        )

        if original_record is None:
            raise HTTPException(
                status_code=404,
                detail="No baseline hourly prediction found. Generate an hourly prediction first."
            )

        original_demand = original_record.predicted_demand

        # Generate prediction using scenario weather
        simulation_result = run_whatif_simulation(
            selected_date=request.prediction_date,
            hour=request.hour,
            workingday=request.workingday,
            temperature_c=request.temperature,
            humidity_pct=request.humidity,
            wind_speed_kmh=request.wind_speed,
            weather_situation=request.weather_situation
        )

        # Save simulation and comparison in MySQL
        saved_record = save_whatif_simulation(
            db=db,
            simulation_data=simulation_result,
            original_demand=original_demand
        )

        return {
            "message": "What-if simulation completed successfully.",
            "simulation_id": saved_record.id,
            "original_demand": original_demand,
            "simulation": simulation_result,
            "demand_difference": saved_record.demand_difference
        }

    except HTTPException:
        raise

    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error)
        )

    except Exception as error:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail=f"Unable to complete simulation: {error}"
        )

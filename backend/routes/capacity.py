from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from backend.database.connection import get_db
from backend.database.schemas import CapacityRequest
from backend.services.capacity_service import (
    calculate_capacity,
    save_capacity_recommendation
)

router = APIRouter(
    prefix="/api/capacity",
    tags=["Capacity Planning"]
)


@router.post("/recommend")
def recommend_capacity(
    request: CapacityRequest,
    db: Session = Depends(get_db)
):
    try:
        # Calculate recommended bicycle capacity
        capacity_result = calculate_capacity(
            predicted_demand=request.predicted_demand,
            safety_buffer_percent=request.safety_buffer_percent
        )

        # Save recommendation in MySQL
        saved_record = save_capacity_recommendation(
            db=db,
            capacity_data=capacity_result
        )

        return {
            "message": "Capacity recommendation generated successfully.",
            "recommendation_id": saved_record.id,
            "capacity": capacity_result
        }

    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error)
        )

    except Exception as error:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail=f"Unable to generate capacity recommendation: {error}"
        )

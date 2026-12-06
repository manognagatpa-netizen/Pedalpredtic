from datetime import date
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from backend.database.connection import get_db
from backend.services.history_service import (
    get_prediction_history,
    get_history_by_type,
    get_history_by_date
)

router = APIRouter(
    prefix="/api/history",
    tags=["Prediction History"]
)


@router.get("/")
def get_all_history(
    limit: int = Query(default=100, ge=1, le=1000),
    db: Session = Depends(get_db)
):
    try:
        records = get_prediction_history(db, limit)

        return {
            "total_records": len(records),
            "history": records
        }

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"Unable to retrieve prediction history: {error}"
        )


@router.get("/type/{prediction_type}")
def get_history_by_prediction_type(
    prediction_type: str,
    limit: int = Query(default=100, ge=1, le=1000),
    db: Session = Depends(get_db)
):
    try:
        records = get_history_by_type(
            db=db,
            prediction_type=prediction_type,
            limit=limit
        )

        return {
            "prediction_type": prediction_type,
            "total_records": len(records),
            "history": records
        }

    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error)
        )

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"Unable to retrieve history: {error}"
        )


@router.get("/date/{selected_date}")
def get_history_by_selected_date(
    selected_date: date,
    db: Session = Depends(get_db)
):
    try:
        records = get_history_by_date(
            db=db,
            selected_date=selected_date
        )

        return {
            "date": selected_date.isoformat(),
            "total_records": len(records),
            "history": records
        }

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"Unable to retrieve date history: {error}"
        )

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from backend.database.connection import get_db
from backend.database.schemas import (
    ActualDemandRequest,
    AnomalyDetectionRequest
)
from backend.database.models import PredictionHistory, ActualDemandRecord

from backend.services.monitoring_service import (
    save_actual_demand,
    detect_demand_anomaly
)

router = APIRouter(
    prefix="/api/monitoring",
    tags=["Monitoring"]
)


@router.post("/actual-demand")
def record_actual_demand(
    request: ActualDemandRequest,
    db: Session = Depends(get_db)
):
    try:
        record = save_actual_demand(
            db=db,
            recorded_date=request.recorded_date,
            hour=request.hour,
            actual_rentals=request.actual_rentals,
            data_source=request.data_source
        )

        return {
            "message": "Actual demand recorded successfully.",
            "record_id": record.id,
            "recorded_date": record.recorded_date,
            "hour": record.hour,
            "actual_rentals": record.actual_rentals,
            "data_source": record.data_source
        }

    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))

    except Exception as error:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail=f"Unable to record actual demand: {error}"
        )


@router.post("/detect-anomaly")
def detect_anomaly(
    request: AnomalyDetectionRequest,
    db: Session = Depends(get_db)
):
    try:
        prediction = db.query(PredictionHistory).filter(
            PredictionHistory.id == request.prediction_id,
            PredictionHistory.prediction_type == "hourly"
        ).first()

        if prediction is None:
            raise HTTPException(
                status_code=404,
                detail="Hourly prediction record not found."
            )

        actual_record = db.query(ActualDemandRecord).filter(
            ActualDemandRecord.id == request.actual_record_id
        ).first()

        if actual_record is None:
            raise HTTPException(
                status_code=404,
                detail="Actual demand record not found."
            )

        if (
            prediction.prediction_date != actual_record.recorded_date
            or prediction.hour != actual_record.hour
        ):
            raise HTTPException(
                status_code=400,
                detail="Prediction and actual demand must have the same date and hour."
            )

        result = detect_demand_anomaly(
            db=db,
            predicted_demand=prediction.predicted_demand,
            actual_demand=actual_record.actual_rentals,
            prediction_id=prediction.id,
            actual_record_id=actual_record.id,
            threshold_percent=request.threshold_percent
        )

        return {
            "message": "Anomaly detection completed successfully.",
            "anomaly_id": result.id,
            "prediction_id": prediction.id,
            "actual_record_id": actual_record.id,
            "predicted_demand": result.predicted_demand,
            "actual_demand": result.actual_demand,
            "difference": result.difference,
            "difference_percent": result.difference_percent,
            "threshold_percent": request.threshold_percent,
            "anomaly_status": result.anomaly_status
        }

    except HTTPException:
        raise

    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))

    except Exception as error:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail=f"Unable to detect anomaly: {error}"
        )

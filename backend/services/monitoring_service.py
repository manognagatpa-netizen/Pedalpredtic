from datetime import date

from sqlalchemy.orm import Session

from backend.database.models import ActualDemandRecord, AnomalyRecord


def save_actual_demand(
    db: Session,
    recorded_date: date,
    hour: int,
    actual_rentals: int,
    data_source: str = "Manual"
):
    if not 0 <= hour <= 23:
        raise ValueError("Hour must be between 0 and 23.")

    if actual_rentals < 0:
        raise ValueError("Actual rentals cannot be negative.")

    record = ActualDemandRecord(
        recorded_date=recorded_date,
        hour=hour,
        actual_rentals=actual_rentals,
        data_source=data_source
    )

    db.add(record)
    db.commit()
    db.refresh(record)

    return record


def detect_demand_anomaly(
    db: Session,
    predicted_demand: float,
    actual_demand: float,
    prediction_id=None,
    actual_record_id=None,
    threshold_percent: float = 20.0
):
    if predicted_demand < 0 or actual_demand < 0:
        raise ValueError("Demand values cannot be negative.")

    if not 0 <= threshold_percent <= 100:
        raise ValueError("Threshold must be between 0 and 100.")

    difference = actual_demand - predicted_demand

    if predicted_demand == 0:
        difference_percent = (
            0.0 if actual_demand == 0 else None
        )
        anomaly_status = (
            "Normal" if actual_demand == 0 else "Anomaly"
        )
    else:
        difference_percent = (
            abs(difference) / predicted_demand
        ) * 100

        anomaly_status = (
            "Anomaly"
            if difference_percent > threshold_percent
            else "Normal"
        )

    record = AnomalyRecord(
        prediction_id=prediction_id,
        actual_record_id=actual_record_id,
        predicted_demand=predicted_demand,
        actual_demand=actual_demand,
        difference=round(difference, 2),
        difference_percent=(
            round(difference_percent, 2)
            if difference_percent is not None else None
        ),
        anomaly_status=anomaly_status
    )

    db.add(record)
    db.commit()
    db.refresh(record)

    return record

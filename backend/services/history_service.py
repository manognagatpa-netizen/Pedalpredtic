from datetime import date

from sqlalchemy.orm import Session

from backend.database.models import PredictionHistory


def get_prediction_history(db: Session, limit: int = 100):
    return (
        db.query(PredictionHistory)
        .order_by(PredictionHistory.created_at.desc())
        .limit(limit)
        .all()
    )


def get_history_by_type(db: Session, prediction_type: str, limit: int = 100):
    if prediction_type not in ["hourly", "daily"]:
        raise ValueError("Prediction type must be hourly or daily.")

    return (
        db.query(PredictionHistory)
        .filter(PredictionHistory.prediction_type == prediction_type)
        .order_by(PredictionHistory.created_at.desc())
        .limit(limit)
        .all()
    )


def get_history_by_date(db: Session, selected_date: date):
    return (
        db.query(PredictionHistory)
        .filter(PredictionHistory.prediction_date == selected_date)
        .order_by(PredictionHistory.created_at.desc())
        .all()
    )


def save_prediction_record(
    db: Session,
    prediction_type: str,
    prediction_date: date,
    workingday: bool,
    predicted_demand: float,
    model_name: str,
    hour=None,
    temperature=None,
    humidity=None,
    wind_speed=None,
    demand_category=None
):
    if prediction_type not in ["hourly", "daily"]:
        raise ValueError("Prediction type must be hourly or daily.")

    record = PredictionHistory(
        prediction_type=prediction_type,
        prediction_date=prediction_date,
        hour=hour,
        workingday=workingday,
        temperature=temperature,
        humidity=humidity,
        wind_speed=wind_speed,
        predicted_demand=predicted_demand,
        demand_category=demand_category,
        model_name=model_name
    )

    db.add(record)
    db.commit()
    db.refresh(record)

    return record

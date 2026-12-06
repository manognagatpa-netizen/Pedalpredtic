from sqlalchemy.orm import Session
from sqlalchemy import func

from backend.database.models import PredictionHistory, ActualDemandRecord, AnomalyRecord


def get_hourly_demand_summary(db: Session):
    results = (
        db.query(
            PredictionHistory.hour,
            func.avg(PredictionHistory.predicted_demand).label("average_demand"),
            func.max(PredictionHistory.predicted_demand).label("maximum_demand"),
            func.min(PredictionHistory.predicted_demand).label("minimum_demand")
        )
        .filter(
            PredictionHistory.prediction_type == "hourly",
            PredictionHistory.hour.isnot(None)
        )
        .group_by(PredictionHistory.hour)
        .order_by(PredictionHistory.hour)
        .all()
    )

    return [
        {
            "hour": row.hour,
            "average_demand": round(float(row.average_demand), 2),
            "maximum_demand": round(float(row.maximum_demand), 2),
            "minimum_demand": round(float(row.minimum_demand), 2)
        }
        for row in results
    ]


def get_daily_demand_summary(db: Session):
    results = (
        db.query(
            PredictionHistory.prediction_date,
            func.avg(PredictionHistory.predicted_demand).label("average_demand"),
            func.max(PredictionHistory.predicted_demand).label("maximum_demand"),
            func.min(PredictionHistory.predicted_demand).label("minimum_demand")
        )
        .filter(PredictionHistory.prediction_type == "daily")
        .group_by(PredictionHistory.prediction_date)
        .order_by(PredictionHistory.prediction_date)
        .all()
    )

    return [
        {
            "date": row.prediction_date.isoformat(),
            "average_demand": round(float(row.average_demand), 2),
            "maximum_demand": round(float(row.maximum_demand), 2),
            "minimum_demand": round(float(row.minimum_demand), 2)
        }
        for row in results
    ]


def get_peak_demand_hours(db: Session, top_n: int = 5):
    results = (
        db.query(
            PredictionHistory.hour,
            func.avg(PredictionHistory.predicted_demand).label("average_demand")
        )
        .filter(
            PredictionHistory.prediction_type == "hourly",
            PredictionHistory.hour.isnot(None)
        )
        .group_by(PredictionHistory.hour)
        .order_by(func.avg(PredictionHistory.predicted_demand).desc())
        .limit(top_n)
        .all()
    )

    return [
        {
            "hour": row.hour,
            "average_demand": round(float(row.average_demand), 2)
        }
        for row in results
    ]


def get_demand_category_distribution(db: Session):
    results = (
        db.query(
            PredictionHistory.demand_category,
            func.count(PredictionHistory.id).label("total")
        )
        .filter(PredictionHistory.demand_category.isnot(None))
        .group_by(PredictionHistory.demand_category)
        .all()
    )

    return [
        {
            "category": row.demand_category,
            "total_predictions": row.total
        }
        for row in results
    ]


def get_actual_vs_predicted(db: Session, limit: int = 100):
    """Return only date/hour pairs that have both an actual and a prediction."""
    predicted = (
        db.query(
            PredictionHistory.prediction_date.label("prediction_date"),
            PredictionHistory.hour.label("hour"),
            func.avg(PredictionHistory.predicted_demand).label("predicted_demand")
        )
        .filter(
            PredictionHistory.prediction_type == "hourly",
            PredictionHistory.hour.isnot(None)
        )
        .group_by(PredictionHistory.prediction_date, PredictionHistory.hour)
        .subquery()
    )

    rows = (
        db.query(
            ActualDemandRecord.recorded_date,
            ActualDemandRecord.hour,
            ActualDemandRecord.actual_rentals,
            predicted.c.predicted_demand
        )
        .join(
            predicted,
            (ActualDemandRecord.recorded_date == predicted.c.prediction_date)
            & (ActualDemandRecord.hour == predicted.c.hour)
        )
        .order_by(ActualDemandRecord.recorded_date.desc(), ActualDemandRecord.hour.desc())
        .limit(limit)
        .all()
    )

    rows = list(reversed(rows))
    return [
        {
            "date": row.recorded_date.isoformat(),
            "hour": row.hour,
            "label": f"{row.recorded_date.isoformat()} {row.hour:02d}:00",
            "actual_demand": int(row.actual_rentals),
            "predicted_demand": round(float(row.predicted_demand), 2)
        }
        for row in rows
    ]


def get_weather_impact_data(db: Session, limit: int = 150):
    rows = (
        db.query(
            PredictionHistory.temperature,
            PredictionHistory.predicted_demand,
            PredictionHistory.prediction_date,
            PredictionHistory.hour
        )
        .filter(PredictionHistory.temperature.isnot(None))
        .order_by(PredictionHistory.created_at.desc())
        .limit(limit)
        .all()
    )
    rows = list(reversed(rows))
    return [
        {
            "temperature": round(float(row.temperature), 2),
            "predicted_demand": round(float(row.predicted_demand), 2),
            "date": row.prediction_date.isoformat(),
            "hour": row.hour
        }
        for row in rows
    ]


def get_seasonal_demand_data(db: Session):
    rows = (
        db.query(PredictionHistory.prediction_date, PredictionHistory.predicted_demand)
        .order_by(PredictionHistory.prediction_date.asc())
        .all()
    )
    month_names = ["Jan", "Feb", "Mar", "Apr", "May", "Jun",
                   "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
    totals = {}
    for row in rows:
        month = row.prediction_date.month
        totals.setdefault(month, []).append(float(row.predicted_demand))
    return [
        {"month": month_names[month - 1], "month_number": month,
         "average_demand": round(sum(values) / len(values), 2),
         "prediction_count": len(values)}
        for month, values in sorted(totals.items())
    ]


def get_anomaly_summary(db: Session):
    rows = db.query(AnomalyRecord).order_by(AnomalyRecord.created_at.desc()).limit(200).all()
    return [
        {
            "id": row.id,
            "anomaly_status": row.anomaly_status,
            "difference_percent": row.difference_percent,
            "predicted_demand": round(float(row.predicted_demand), 2),
            "actual_demand": round(float(row.actual_demand), 2),
            "created_at": row.created_at.isoformat() if row.created_at else None
        }
        for row in reversed(rows)
    ]


from datetime import datetime

from sqlalchemy import (
    Column,
    Integer,
    Float,
    String,
    Boolean,
    Date,
    DateTime,
    ForeignKey
)

from backend.database.connection import Base


# ==========================================
# 1. PREDICTION HISTORY TABLE
# ==========================================

class PredictionHistory(Base):
    __tablename__ = "prediction_history"

    id = Column(Integer, primary_key=True, index=True)

    prediction_type = Column(String(20), nullable=False)

    prediction_date = Column(Date, nullable=False)
    hour = Column(Integer, nullable=True)
    workingday = Column(Boolean, nullable=False)

    temperature = Column(Float, nullable=True)
    humidity = Column(Float, nullable=True)
    wind_speed = Column(Float, nullable=True)

    predicted_demand = Column(Float, nullable=False)
    demand_category = Column(String(20), nullable=True)

    model_name = Column(String(100), nullable=False)

    created_at = Column(DateTime, default=datetime.utcnow)


# ==========================================
# 2. WEATHER RECORDS TABLE
# ==========================================

class WeatherRecord(Base):
    __tablename__ = "weather_records"

    id = Column(Integer, primary_key=True, index=True)

    weather_date = Column(Date, nullable=False)
    hour = Column(Integer, nullable=True)

    temperature = Column(Float, nullable=False)
    humidity = Column(Float, nullable=False)
    wind_speed = Column(Float, nullable=False)

    weather_condition = Column(String(100), nullable=True)
    weather_source = Column(String(30), nullable=False)

    created_at = Column(DateTime, default=datetime.utcnow)


# ==========================================
# 3. CAPACITY RECOMMENDATIONS TABLE
# ==========================================

class CapacityRecommendation(Base):
    __tablename__ = "capacity_recommendations"

    id = Column(Integer, primary_key=True, index=True)

    prediction_id = Column(
        Integer,
        ForeignKey("prediction_history.id"),
        nullable=True
    )

    predicted_demand = Column(Float, nullable=False)

    safety_buffer_percent = Column(Float, nullable=False)
    recommended_capacity = Column(Integer, nullable=False)

    explanation = Column(String(500), nullable=True)

    created_at = Column(DateTime, default=datetime.utcnow)


# ==========================================
# 4. WHAT-IF SIMULATIONS TABLE
# ==========================================

class WhatIfSimulation(Base):
    __tablename__ = "what_if_simulations"

    id = Column(Integer, primary_key=True, index=True)

    simulation_date = Column(Date, nullable=False)
    hour = Column(Integer, nullable=False)

    workingday = Column(Boolean, nullable=False)

    temperature = Column(Float, nullable=False)
    humidity = Column(Float, nullable=False)
    wind_speed = Column(Float, nullable=False)

    original_demand = Column(Float, nullable=False)
    simulated_demand = Column(Float, nullable=False)

    demand_difference = Column(Float, nullable=False)

    created_at = Column(DateTime, default=datetime.utcnow)


# ==========================================
# 5. ACTUAL DEMAND RECORDS TABLE
# ==========================================

class ActualDemandRecord(Base):
    __tablename__ = "actual_demand_records"

    id = Column(Integer, primary_key=True, index=True)

    recorded_date = Column(Date, nullable=False)
    hour = Column(Integer, nullable=False)

    actual_rentals = Column(Integer, nullable=False)

    data_source = Column(String(100), nullable=True)

    created_at = Column(DateTime, default=datetime.utcnow)


# ==========================================
# 6. ANOMALY RECORDS TABLE
# ==========================================

class AnomalyRecord(Base):
    __tablename__ = "anomaly_records"

    id = Column(Integer, primary_key=True, index=True)

    prediction_id = Column(
        Integer,
        ForeignKey("prediction_history.id"),
        nullable=True
    )

    actual_record_id = Column(
        Integer,
        ForeignKey("actual_demand_records.id"),
        nullable=True
    )

    predicted_demand = Column(Float, nullable=False)
    actual_demand = Column(Float, nullable=False)

    difference = Column(Float, nullable=False)
    difference_percent = Column(Float, nullable=True)

    anomaly_status = Column(String(30), nullable=False)

    created_at = Column(DateTime, default=datetime.utcnow)


print("Pedalpredtic database models loaded successfully.")

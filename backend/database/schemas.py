from datetime import date
from typing import Optional, Literal

from pydantic import BaseModel, Field


# =====================================
# HOURLY PREDICTION INPUT
# =====================================

class HourlyPredictionRequest(BaseModel):
    prediction_date: date
    hour: int = Field(ge=0, le=23)
    workingday: bool

    weather_source: Literal["automatic", "manual"] = "automatic"

    temperature: Optional[float] = Field(default=None, ge=-50, le=60)
    humidity: Optional[float] = Field(default=None, ge=0, le=100)
    wind_speed: Optional[float] = Field(default=None, ge=0)
    weather_situation: Optional[int] = Field(default=None, ge=1, le=4)


# =====================================
# DAILY PREDICTION INPUT
# =====================================

class DailyPredictionRequest(BaseModel):
    prediction_date: date
    workingday: bool

    weather_source: Literal["automatic", "manual"] = "automatic"

    temperature: Optional[float] = Field(default=None, ge=-50, le=60)
    humidity: Optional[float] = Field(default=None, ge=0, le=100)
    wind_speed: Optional[float] = Field(default=None, ge=0)
    weather_situation: Optional[int] = Field(default=None, ge=1, le=4)


# =====================================
# WEATHER INPUT
# =====================================

class WeatherInput(BaseModel):
    temperature: float = Field(ge=-50, le=60)
    humidity: float = Field(ge=0, le=100)
    wind_speed: float = Field(ge=0)
    weather_situation: int = Field(ge=1, le=4)


# =====================================
# CAPACITY PLANNING INPUT
# =====================================

class CapacityRequest(BaseModel):
    predicted_demand: float = Field(ge=0)
    safety_buffer_percent: float = Field(ge=0, le=100)


# =====================================
# WHAT-IF SIMULATION INPUT
# =====================================

class WhatIfRequest(BaseModel):
    prediction_date: date
    hour: int = Field(ge=0, le=23)
    workingday: bool

    temperature: float = Field(ge=-50, le=60)
    humidity: float = Field(ge=0, le=100)
    wind_speed: float = Field(ge=0)
    weather_situation: int = Field(ge=1, le=4)


# =====================================
# ACTUAL DEMAND INPUT
# =====================================

class ActualDemandRequest(BaseModel):
    recorded_date: date
    hour: int = Field(ge=0, le=23)
    actual_rentals: int = Field(ge=0)
    data_source: Optional[str] = "Manual"

class AnomalyDetectionRequest(BaseModel):
    prediction_id: int = Field(gt=0)
    actual_record_id: int = Field(gt=0)
    threshold_percent: float = Field(default=20.0, ge=0, le=100)
# =====================================
# STANDARD API RESPONSE
# =====================================

class MessageResponse(BaseModel):
    message: str
    status: str = "success"
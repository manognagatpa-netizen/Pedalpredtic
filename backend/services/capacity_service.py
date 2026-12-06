def calculate_capacity(predicted_demand, safety_buffer_percent):
    if predicted_demand < 0:
        raise ValueError("Predicted demand cannot be negative.")

    if not 0 <= safety_buffer_percent <= 100:
        raise ValueError("Safety buffer must be between 0 and 100.")

    buffer_amount = predicted_demand * (safety_buffer_percent / 100)

    recommended_capacity = predicted_demand + buffer_amount

    return {
        "predicted_demand": round(predicted_demand, 2),
        "safety_buffer_percent": safety_buffer_percent,
        "buffer_amount": round(buffer_amount, 2),
        "recommended_capacity": round(recommended_capacity)
    }

from backend.database.models import CapacityRecommendation


def save_capacity_recommendation(db, capacity_data, prediction_id=None):
    recommendation = CapacityRecommendation(
        prediction_id=prediction_id,
        predicted_demand=capacity_data["predicted_demand"],
        safety_buffer_percent=capacity_data["safety_buffer_percent"],
        recommended_capacity=capacity_data["recommended_capacity"],
        explanation=(
            f"Recommended capacity includes a "
            f"{capacity_data['safety_buffer_percent']}% "
            f"safety buffer."
        )
    )

    db.add(recommendation)
    db.commit()
    db.refresh(recommendation)

    return recommendation

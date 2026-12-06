from pathlib import Path
from functools import lru_cache
import joblib


# Get the models directory
MODEL_DIR = Path(__file__).resolve().parent / "models"

# Model file paths
RANDOM_FOREST_PATH = MODEL_DIR / "random_forest_bike_demand.pkl"
FEATURES_PATH = MODEL_DIR / "bike_demand_features.pkl"
CLUSTERING_PATH = MODEL_DIR / "clustering_bike_demand.joblib"


@lru_cache(maxsize=1)
def load_models():
    """Load all saved ML models and artifacts only once."""

    # Check whether all model files exist
    required_files = [
        RANDOM_FOREST_PATH,
        FEATURES_PATH,
        CLUSTERING_PATH
    ]

    for file_path in required_files:
        if not file_path.exists():
            raise FileNotFoundError(
                f"Required model file not found: {file_path}"
            )

    # Load Random Forest model
    random_forest_model = joblib.load(RANDOM_FOREST_PATH)

    # Load feature names in the original training order
    features = joblib.load(FEATURES_PATH)

    # Load K-Means model, scaler and cluster labels
    clustering_bundle = joblib.load(CLUSTERING_PATH)

    # Validate Random Forest feature compatibility
    if random_forest_model.n_features_in_ != len(features):
        raise ValueError(
            "Feature count does not match the Random Forest model."
        )

    if list(random_forest_model.feature_names_in_) != list(features):
        raise ValueError(
            "Feature order does not match the trained Random Forest model."
        )

    print("All ML models loaded successfully!")

    return {
        "random_forest": random_forest_model,
        "features": features,
        "clustering": clustering_bundle["model"],
        "clustering_scaler": clustering_bundle["scaler"],
        "clustering_features": clustering_bundle["features"],
        "cluster_labels": clustering_bundle["label_map"]
    }

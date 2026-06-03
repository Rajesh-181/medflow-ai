"""
data_loader.py — ML Module
===========================
Loads and generates synthetic emergency medical datasets for model training.
"""

import numpy as np
import pandas as pd
from sklearn.model_selection import train_test_split
from datetime import datetime, timedelta
import random
import logging

logger = logging.getLogger(__name__)

EMERGENCY_TYPES = [
    "Cardiac Arrest", "Stroke", "Trauma", "Burns",
    "Respiratory Failure", "Sepsis", "Overdose", "Fracture",
]

HOSPITALS = [
    "Apollo Chennai", "MIOT International", "Fortis Malar",
    "SRMC", "Gleneagles Global", "Kauvery Hospital",
]

WEATHER_CONDITIONS = ["Clear", "Rain", "Heavy Rain", "Fog", "Storm"]


def generate_synthetic_data(n_samples: int = 10000, random_seed: int = 42) -> pd.DataFrame:
    """
    Generate a realistic synthetic emergency medical dataset.

    Features:
        - patient_age          : int [1, 95]
        - severity_score       : float [1.0, 10.0]
        - distance_km          : float [0.5, 50.0]
        - hour_of_day          : int [0, 23]
        - hospital_capacity    : float [0.0, 1.0] remaining capacity ratio
        - traffic_density      : float [0.0, 1.0]
        - emergency_type_enc   : int (label encoded)
        - weather_enc          : int (label encoded)
        - is_weekend           : int [0, 1]
        - num_nearby_hospitals : int [1, 6]

    Target:
        - optimal_hospital_idx : int (index into HOSPITALS list)
        - survival_probability : float [0.0, 1.0]
        - severity_label       : int [0=low,1=medium,2=high,3=critical]
    """
    np.random.seed(random_seed)
    random.seed(random_seed)

    n = n_samples
    ages = np.random.randint(1, 96, size=n)
    severity_scores = np.round(np.random.uniform(1.0, 10.0, size=n), 2)
    distances = np.round(np.random.uniform(0.5, 50.0, size=n), 2)
    hours = np.random.randint(0, 24, size=n)
    capacity = np.round(np.random.uniform(0.05, 1.0, size=n), 3)
    traffic = np.round(np.random.uniform(0.0, 1.0, size=n), 3)
    emergency_enc = np.random.randint(0, len(EMERGENCY_TYPES), size=n)
    weather_enc = np.random.randint(0, len(WEATHER_CONDITIONS), size=n)
    is_weekend = np.random.randint(0, 2, size=n)
    nearby_count = np.random.randint(1, 7, size=n)

    # Derive labels deterministically from features + noise
    # Severity label: 0=low, 1=medium, 2=high, 3=critical
    severity_labels = np.digitize(
        severity_scores + np.random.normal(0, 0.3, n),
        bins=[3.5, 6.0, 8.5]
    ).clip(0, 3)

    # Survival probability — influenced by severity, age, capacity, distance
    base_survival = (
        0.95
        - 0.05 * (severity_scores / 10)
        - 0.003 * (ages / 100)
        - 0.02 * (1 - capacity)
        - 0.005 * (distances / 50)
        - 0.02 * (weather_enc / 4)
    )
    survival_prob = np.clip(base_survival + np.random.normal(0, 0.04, n), 0.05, 0.99)

    # Optimal hospital: nearest hospital with most capacity
    optimal_hospital = (
        np.round(
            (capacity * 3 + (1 - distances / 50) * 2 + nearby_count * 0.5 + np.random.randn(n))
        ) % len(HOSPITALS)
    ).astype(int).clip(0, len(HOSPITALS) - 1)

    df = pd.DataFrame({
        "patient_age": ages,
        "severity_score": severity_scores,
        "distance_km": distances,
        "hour_of_day": hours,
        "hospital_capacity": capacity,
        "traffic_density": traffic,
        "emergency_type_enc": emergency_enc,
        "weather_enc": weather_enc,
        "is_weekend": is_weekend,
        "num_nearby_hospitals": nearby_count,
        # Targets
        "severity_label": severity_labels,
        "survival_probability": np.round(survival_prob, 4),
        "optimal_hospital_idx": optimal_hospital,
        "optimal_hospital_name": [HOSPITALS[i] for i in optimal_hospital],
        "emergency_type": [EMERGENCY_TYPES[i] for i in emergency_enc],
        "weather": [WEATHER_CONDITIONS[i] for i in weather_enc],
        # Timestamp simulation
        "timestamp": [
            datetime(2024, 1, 1) + timedelta(hours=int(h), minutes=random.randint(0, 59))
            for h in np.random.uniform(0, 8760, n)
        ],
    })

    logger.info(f"Generated synthetic dataset: {len(df)} records, {df.shape[1]} columns")
    return df


def load_dataset(
    filepath: str = None,
    n_samples: int = 10000,
    test_size: float = 0.2,
    val_size: float = 0.1,
    random_state: int = 42,
) -> dict:
    """
    Load or generate dataset and split into train / validation / test sets.

    Returns:
        dict with keys:
            X_train, X_val, X_test : pd.DataFrame  (features)
            y_severity_*           : pd.Series      (severity label)
            y_survival_*           : pd.Series      (survival probability)
            y_routing_*            : pd.Series      (optimal hospital index)
            feature_cols           : list[str]
            df_full                : pd.DataFrame   (complete dataset)
    """
    if filepath is not None:
        try:
            df = pd.read_csv(filepath, parse_dates=["timestamp"])
            logger.info(f"Loaded dataset from {filepath}: {len(df)} records")
        except FileNotFoundError:
            logger.warning(f"File not found: {filepath}. Generating synthetic data.")
            df = generate_synthetic_data(n_samples)
    else:
        df = generate_synthetic_data(n_samples)

    feature_cols = [
        "patient_age", "severity_score", "distance_km", "hour_of_day",
        "hospital_capacity", "traffic_density", "emergency_type_enc",
        "weather_enc", "is_weekend", "num_nearby_hospitals",
    ]

    X = df[feature_cols]
    y_severity = df["severity_label"]
    y_survival = df["survival_probability"]
    y_routing = df["optimal_hospital_idx"]

    # First split: train+val vs test
    X_trainval, X_test, ys_trainval, ys_test, yv_trainval, yv_test, yr_trainval, yr_test = (
        train_test_split(X, y_severity, y_survival, y_routing,
                         test_size=test_size, random_state=random_state)
    )

    # Second split: train vs val
    adjusted_val = val_size / (1 - test_size)
    X_train, X_val, ys_train, ys_val, yv_train, yv_val, yr_train, yr_val = (
        train_test_split(X_trainval, ys_trainval, yv_trainval, yr_trainval,
                         test_size=adjusted_val, random_state=random_state)
    )

    logger.info(
        f"Dataset split — Train: {len(X_train)}, Val: {len(X_val)}, Test: {len(X_test)}"
    )

    return {
        "X_train": X_train, "X_val": X_val, "X_test": X_test,
        "y_severity_train": ys_train, "y_severity_val": ys_val, "y_severity_test": ys_test,
        "y_survival_train": yv_train, "y_survival_val": yv_val, "y_survival_test": yv_test,
        "y_routing_train": yr_train, "y_routing_val": yr_val, "y_routing_test": yr_test,
        "feature_cols": feature_cols,
        "df_full": df,
    }

"""
predictor.py — ML Module
=========================
Real-time inference engine that wraps all trained models.
Accepts raw emergency input and returns routing recommendations,
severity classification, and survival probability in a single call.
"""

import numpy as np
import pandas as pd
import logging
from typing import Dict, Any, Optional
from dataclasses import dataclass, field, asdict

from .models import (
    SeverityClassifier,
    EmergencyRoutingModel,
    HospitalSelectionModel,
    OutcomePredictionModel,
)
from .utils import load_model

logger = logging.getLogger(__name__)

SEVERITY_LABELS = {0: "Low", 1: "Medium", 2: "High", 3: "Critical"}
HOSPITALS = [
    "Apollo Chennai", "MIOT International", "Fortis Malar",
    "SRMC", "Gleneagles Global", "Kauvery Hospital",
]
EMERGENCY_TYPES = [
    "Cardiac Arrest", "Stroke", "Trauma", "Burns",
    "Respiratory Failure", "Sepsis", "Overdose", "Fracture",
]
WEATHER_CONDITIONS = ["Clear", "Rain", "Heavy Rain", "Fog", "Storm"]

FEATURE_COLS = [
    "patient_age", "severity_score", "distance_km", "hour_of_day",
    "hospital_capacity", "traffic_density", "emergency_type_enc",
    "weather_enc", "is_weekend", "num_nearby_hospitals",
]


@dataclass
class EmergencyInput:
    """Structured input for a single emergency case."""
    patient_age: int                  # Age in years
    severity_score: float             # Clinical severity 1.0–10.0
    distance_km: float                # Distance to nearest hospital
    hour_of_day: int                  # 0–23
    hospital_capacity: float          # Remaining capacity ratio 0.0–1.0
    traffic_density: float            # Traffic load 0.0–1.0
    emergency_type: str               # e.g. "Cardiac Arrest"
    weather: str = "Clear"            # e.g. "Clear", "Rain"
    is_weekend: int = 0               # 0=weekday, 1=weekend
    num_nearby_hospitals: int = 3     # Count of hospitals in range

    def to_feature_dict(self) -> dict:
        etype_enc = EMERGENCY_TYPES.index(self.emergency_type) if self.emergency_type in EMERGENCY_TYPES else 0
        weather_enc = WEATHER_CONDITIONS.index(self.weather) if self.weather in WEATHER_CONDITIONS else 0
        return {
            "patient_age": self.patient_age,
            "severity_score": self.severity_score,
            "distance_km": self.distance_km,
            "hour_of_day": self.hour_of_day,
            "hospital_capacity": self.hospital_capacity,
            "traffic_density": self.traffic_density,
            "emergency_type_enc": etype_enc,
            "weather_enc": weather_enc,
            "is_weekend": self.is_weekend,
            "num_nearby_hospitals": self.num_nearby_hospitals,
        }

    def to_dataframe(self) -> pd.DataFrame:
        return pd.DataFrame([self.to_feature_dict()])[FEATURE_COLS]


@dataclass
class PredictionResult:
    """Structured output from the real-time predictor."""
    # Severity
    severity_label: str
    severity_class: int
    severity_probabilities: Dict[str, float]

    # Routing
    recommended_hospital: str
    hospital_ranking: Dict[str, float]

    # Survival
    survival_probability: float
    risk_level: str

    # Metadata
    confidence_score: float
    inference_time_ms: float
    model_version: str = "v1.0"

    def to_dict(self) -> dict:
        return asdict(self)

    def summary(self) -> str:
        return (
            f"[MedRoute Prediction]\n"
            f"  Patient Severity : {self.severity_label} (class {self.severity_class})\n"
            f"  Recommended Hosp : {self.recommended_hospital}\n"
            f"  Survival Prob    : {self.survival_probability:.1%}\n"
            f"  Risk Level       : {self.risk_level}\n"
            f"  Confidence       : {self.confidence_score:.1%}\n"
            f"  Inference Time   : {self.inference_time_ms:.1f}ms"
        )


class RealTimePredictor:
    """
    Unified inference interface for MedRoute AI.

    Usage:
        predictor = RealTimePredictor()
        predictor.load_models("models/")

        input_ = EmergencyInput(
            patient_age=65,
            severity_score=8.5,
            distance_km=4.2,
            hour_of_day=14,
            hospital_capacity=0.6,
            traffic_density=0.4,
            emergency_type="Cardiac Arrest",
        )
        result = predictor.predict(input_)
        print(result.summary())
    """

    def __init__(self):
        self.severity_model: Optional[SeverityClassifier] = None
        self.routing_model: Optional[EmergencyRoutingModel] = None
        self.hospital_model: Optional[HospitalSelectionModel] = None
        self.outcome_model: Optional[OutcomePredictionModel] = None
        self._models_loaded = False

    def set_models(
        self,
        severity: SeverityClassifier,
        routing: EmergencyRoutingModel,
        hospital: HospitalSelectionModel,
        outcome: OutcomePredictionModel,
    ) -> None:
        """Attach pre-trained model instances directly."""
        self.severity_model = severity
        self.routing_model = routing
        self.hospital_model = hospital
        self.outcome_model = outcome
        self._models_loaded = True
        logger.info("RealTimePredictor: all models loaded in memory.")

    def load_models(self, model_dir: str) -> None:
        """Load serialised models from disk."""
        self.severity_model = load_model(model_dir, "severity_classifier")
        self.routing_model = load_model(model_dir, "routing_model")
        self.hospital_model = load_model(model_dir, "hospital_selection_model")
        self.outcome_model = load_model(model_dir, "outcome_predictor")
        self._models_loaded = True
        logger.info(f"RealTimePredictor: all models loaded from {model_dir}")

    def predict(self, emergency: EmergencyInput) -> PredictionResult:
        """
        Run full inference pipeline for a single emergency case.
        Returns a PredictionResult with severity, routing, and survival info.
        """
        if not self._models_loaded:
            raise RuntimeError("Models not loaded. Call set_models() or load_models() first.")

        import time
        t0 = time.time()

        X = emergency.to_dataframe()

        # 1. Severity classification
        sev_class = int(self.severity_model.predict(X)[0])
        sev_proba = self.severity_model.predict_proba(X)[0]
        sev_label = SEVERITY_LABELS[sev_class]
        sev_proba_dict = {SEVERITY_LABELS[i]: round(float(p), 4) for i, p in enumerate(sev_proba)}

        # 2. Hospital routing
        hosp_idx = int(self.routing_model.predict(X)[0])
        hosp_name = HOSPITALS[hosp_idx % len(HOSPITALS)]
        hosp_ranking = self.routing_model.rank_hospitals(X).to_dict()

        # 3. Survival probability
        survival_prob = float(self.outcome_model.predict(X)[0])
        risk_level = self.outcome_model.predict_risk_level(X)[0]

        # Overall confidence: mean of top severity proba + survival clamp
        confidence = (max(sev_proba) + min(survival_prob, 1.0)) / 2

        elapsed_ms = (time.time() - t0) * 1000

        result = PredictionResult(
            severity_label=sev_label,
            severity_class=sev_class,
            severity_probabilities=sev_proba_dict,
            recommended_hospital=hosp_name,
            hospital_ranking=hosp_ranking,
            survival_probability=round(survival_prob, 4),
            risk_level=risk_level,
            confidence_score=round(confidence, 4),
            inference_time_ms=round(elapsed_ms, 2),
        )

        logger.info(f"Prediction complete in {elapsed_ms:.1f}ms → {sev_label} | {hosp_name}")
        return result

    def batch_predict(self, emergencies: list) -> list:
        """Run predictions for a list of EmergencyInput objects."""
        return [self.predict(e) for e in emergencies]

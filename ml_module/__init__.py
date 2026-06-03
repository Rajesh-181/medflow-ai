"""
MedRoute AI - Machine Learning Module
=====================================
Provides emergency routing prediction, hospital selection optimization,
patient outcome prediction, and severity classification models.
"""

from .data_loader import load_dataset, generate_synthetic_data
from .models import (
    EmergencyRoutingModel,
    SeverityClassifier,
    HospitalSelectionModel,
    OutcomePredictionModel,
)
from .trainer import ModelTrainer
from .evaluator import ModelEvaluator
from .predictor import RealTimePredictor
from .utils import save_model, load_model, get_model_metadata

__version__ = "1.0.0"
__all__ = [
    "load_dataset",
    "generate_synthetic_data",
    "EmergencyRoutingModel",
    "SeverityClassifier",
    "HospitalSelectionModel",
    "OutcomePredictionModel",
    "ModelTrainer",
    "ModelEvaluator",
    "RealTimePredictor",
    "save_model",
    "load_model",
    "get_model_metadata",
]

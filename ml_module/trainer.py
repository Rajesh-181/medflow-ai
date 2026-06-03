"""
trainer.py — ML Module
========================
Orchestrates training of all MedRoute AI models with cross-validation,
hyperparameter tuning via GridSearchCV, and detailed metrics logging.
"""

import logging
import time
import numpy as np
import pandas as pd
from typing import Optional, Dict, Any
from sklearn.model_selection import StratifiedKFold, cross_validate
from sklearn.model_selection import GridSearchCV
from sklearn.metrics import (
    accuracy_score, f1_score, roc_auc_score,
    mean_squared_error, r2_score,
)

from .models import (
    SeverityClassifier,
    EmergencyRoutingModel,
    HospitalSelectionModel,
    OutcomePredictionModel,
)
from .utils import save_model

logger = logging.getLogger(__name__)


class ModelTrainer:
    """
    Orchestrates end-to-end model training for all MedRoute AI components.
    Supports:
      - Individual model training
      - Full pipeline training (all models)
      - Cross-validation
      - Hyperparameter tuning (GridSearchCV)
      - Auto model saving
    """

    def __init__(
        self,
        save_dir: str = "models/",
        cv_folds: int = 5,
        random_state: int = 42,
        verbose: bool = True,
    ):
        self.save_dir = save_dir
        self.cv_folds = cv_folds
        self.random_state = random_state
        self.verbose = verbose
        self.training_history: Dict[str, Any] = {}

    # ─────────────────────────────────────────
    # Train ALL models in sequence
    # ─────────────────────────────────────────
    def train_all(self, data: dict) -> Dict[str, Any]:
        """
        Train all four models using the provided data dictionary
        (as returned by data_loader.load_dataset).

        Returns dict: {model_name -> {'model': ..., 'metrics': ...}}
        """
        logger.info("=" * 60)
        logger.info("   MedRoute AI — Full Training Pipeline")
        logger.info("=" * 60)

        results = {}

        results["severity_classifier"] = self.train_severity_classifier(data)
        results["routing_model"] = self.train_routing_model(data)
        results["hospital_selection"] = self.train_hospital_selection(data)
        results["outcome_predictor"] = self.train_outcome_predictor(data)

        logger.info("\n✅ All models trained successfully.")
        self.training_history = results
        return results

    # ─────────────────────────────────────────
    # 1. Train Severity Classifier
    # ─────────────────────────────────────────
    def train_severity_classifier(self, data: dict) -> dict:
        logger.info("\n[1/4] Training SeverityClassifier (XGBoost)...")
        start = time.time()

        model = SeverityClassifier(
            n_estimators=300,
            max_depth=6,
            learning_rate=0.05,
        )
        model.fit(
            data["X_train"], data["y_severity_train"],
            data["X_val"], data["y_severity_val"],
            verbose=self.verbose,
        )

        # Evaluate
        y_pred = model.predict(data["X_test"])
        y_proba = model.predict_proba(data["X_test"])
        metrics = self._compute_classification_metrics(
            data["y_severity_test"], y_pred, y_proba, n_classes=4
        )
        metrics["training_time_sec"] = round(time.time() - start, 2)

        logger.info(f"   ✔ Accuracy: {metrics['accuracy']:.4f} | F1: {metrics['f1_weighted']:.4f} | Time: {metrics['training_time_sec']}s")

        save_model(model, self.save_dir, "severity_classifier")
        return {"model": model, "metrics": metrics}

    # ─────────────────────────────────────────
    # 2. Train Emergency Routing Model
    # ─────────────────────────────────────────
    def train_routing_model(self, data: dict) -> dict:
        logger.info("\n[2/4] Training EmergencyRoutingModel (Random Forest)...")
        start = time.time()

        model = EmergencyRoutingModel(
            n_estimators=500,
            max_depth=20,
        )
        model.fit(data["X_train"], data["y_routing_train"])

        y_pred = model.predict(data["X_test"])
        y_proba = model.predict_proba(data["X_test"])
        n_classes = len(np.unique(data["y_routing_train"]))
        metrics = self._compute_classification_metrics(
            data["y_routing_test"], y_pred, y_proba, n_classes=n_classes
        )
        metrics["training_time_sec"] = round(time.time() - start, 2)

        logger.info(f"   ✔ Accuracy: {metrics['accuracy']:.4f} | F1: {metrics['f1_weighted']:.4f} | Time: {metrics['training_time_sec']}s")

        save_model(model, self.save_dir, "routing_model")
        return {"model": model, "metrics": metrics}

    # ─────────────────────────────────────────
    # 3. Train Hospital Selection Model
    # ─────────────────────────────────────────
    def train_hospital_selection(self, data: dict) -> dict:
        logger.info("\n[3/4] Training HospitalSelectionModel (Gradient Boosting)...")
        start = time.time()

        model = HospitalSelectionModel(
            n_estimators=200,
            learning_rate=0.08,
        )
        model.fit(data["X_train"], data["y_routing_train"])

        y_pred = model.predict(data["X_test"])
        n_classes = len(np.unique(data["y_routing_train"]))
        y_proba = model.predict_proba(data["X_test"])
        metrics = self._compute_classification_metrics(
            data["y_routing_test"], y_pred, y_proba, n_classes=n_classes
        )
        metrics["training_time_sec"] = round(time.time() - start, 2)

        logger.info(f"   ✔ Accuracy: {metrics['accuracy']:.4f} | F1: {metrics['f1_weighted']:.4f} | Time: {metrics['training_time_sec']}s")

        save_model(model, self.save_dir, "hospital_selection_model")
        return {"model": model, "metrics": metrics}

    # ─────────────────────────────────────────
    # 4. Train Outcome Prediction Model
    # ─────────────────────────────────────────
    def train_outcome_predictor(self, data: dict) -> dict:
        logger.info("\n[4/4] Training OutcomePredictionModel (XGBoost Regressor)...")
        start = time.time()

        model = OutcomePredictionModel(
            n_estimators=400,
            max_depth=7,
            learning_rate=0.04,
        )
        model.fit(
            data["X_train"], data["y_survival_train"],
            data["X_val"], data["y_survival_val"],
            verbose=self.verbose,
        )

        y_pred = model.predict(data["X_test"])
        metrics = self._compute_regression_metrics(data["y_survival_test"], y_pred)
        metrics["training_time_sec"] = round(time.time() - start, 2)

        logger.info(f"   ✔ RMSE: {metrics['rmse']:.4f} | R²: {metrics['r2']:.4f} | Time: {metrics['training_time_sec']}s")

        save_model(model, self.save_dir, "outcome_predictor")
        return {"model": model, "metrics": metrics}

    # ─────────────────────────────────────────
    # Cross-Validation
    # ─────────────────────────────────────────
    def cross_validate_severity(
        self, model: SeverityClassifier, X: pd.DataFrame, y: pd.Series
    ) -> Dict[str, float]:
        """Run stratified k-fold CV on the severity classifier."""
        logger.info(f"Running {self.cv_folds}-fold cross-validation on SeverityClassifier...")
        cv = StratifiedKFold(n_splits=self.cv_folds, shuffle=True, random_state=self.random_state)
        results = cross_validate(
            model.model, X, y,
            cv=cv,
            scoring=["accuracy", "f1_weighted"],
            return_train_score=True,
            n_jobs=-1,
        )
        summary = {
            "cv_accuracy_mean": np.mean(results["test_accuracy"]),
            "cv_accuracy_std": np.std(results["test_accuracy"]),
            "cv_f1_mean": np.mean(results["test_f1_weighted"]),
            "cv_f1_std": np.std(results["test_f1_weighted"]),
        }
        logger.info(f"CV Accuracy: {summary['cv_accuracy_mean']:.4f} ± {summary['cv_accuracy_std']:.4f}")
        return summary

    # ─────────────────────────────────────────
    # Hyperparameter Tuning
    # ─────────────────────────────────────────
    def tune_severity_classifier(
        self, X_train: pd.DataFrame, y_train: pd.Series
    ) -> Dict[str, Any]:
        """Grid search over key XGBoost hyperparameters."""
        from xgboost import XGBClassifier

        logger.info("Starting GridSearchCV for SeverityClassifier...")
        param_grid = {
            "n_estimators": [100, 200, 300],
            "max_depth": [4, 6, 8],
            "learning_rate": [0.01, 0.05, 0.1],
        }
        base_model = XGBClassifier(
            objective="multi:softprob", num_class=4,
            use_label_encoder=False, eval_metric="mlogloss",
            n_jobs=-1, random_state=self.random_state,
        )
        gs = GridSearchCV(
            base_model, param_grid, cv=3,
            scoring="accuracy", n_jobs=-1, verbose=1,
        )
        gs.fit(X_train, y_train)
        logger.info(f"Best params: {gs.best_params_} | Best CV score: {gs.best_score_:.4f}")
        return {"best_params": gs.best_params_, "best_score": gs.best_score_, "search": gs}

    # ─────────────────────────────────────────
    # Private metric helpers
    # ─────────────────────────────────────────
    @staticmethod
    def _compute_classification_metrics(y_true, y_pred, y_proba, n_classes: int) -> dict:
        metrics = {
            "accuracy": accuracy_score(y_true, y_pred),
            "f1_weighted": f1_score(y_true, y_pred, average="weighted", zero_division=0),
            "f1_macro": f1_score(y_true, y_pred, average="macro", zero_division=0),
        }
        try:
            if n_classes == 2:
                metrics["roc_auc"] = roc_auc_score(y_true, y_proba[:, 1])
            else:
                metrics["roc_auc"] = roc_auc_score(
                    y_true, y_proba, multi_class="ovr", average="weighted"
                )
        except Exception:
            metrics["roc_auc"] = None
        return metrics

    @staticmethod
    def _compute_regression_metrics(y_true, y_pred) -> dict:
        mse = mean_squared_error(y_true, y_pred)
        return {
            "mse": mse,
            "rmse": np.sqrt(mse),
            "r2": r2_score(y_true, y_pred),
            "mae": np.mean(np.abs(y_true - y_pred)),
        }

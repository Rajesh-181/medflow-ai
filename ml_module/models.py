"""
models.py — ML Module
======================
Defines all machine learning models used by the MedRoute AI platform:
  1. SeverityClassifier       — XGBoost multi-class classification
  2. EmergencyRoutingModel    — Random Forest with hospital selection
  3. HospitalSelectionModel   — Gradient Boosting for hospital ranking
  4. OutcomePredictionModel   — XGBoost regression for survival probability
"""

import numpy as np
import pandas as pd
import logging
from sklearn.ensemble import RandomForestClassifier, GradientBoostingClassifier
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler, LabelEncoder
from sklearn.base import BaseEstimator, ClassifierMixin
from xgboost import XGBClassifier, XGBRegressor
from typing import Optional, List, Tuple

logger = logging.getLogger(__name__)

SEVERITY_LABELS = {0: "Low", 1: "Medium", 2: "High", 3: "Critical"}
HOSPITALS = [
    "Apollo Chennai", "MIOT International", "Fortis Malar",
    "SRMC", "Gleneagles Global", "Kauvery Hospital",
]


# ─────────────────────────────────────────────
# 1. Severity Classifier (XGBoost)
# ─────────────────────────────────────────────
class SeverityClassifier:
    """
    Multi-class XGBoost classifier that predicts patient severity:
      0 = Low  |  1 = Medium  |  2 = High  |  3 = Critical

    Uses severity_score, patient_age, emergency_type_enc, and vitals
    as primary drivers.
    """

    def __init__(
        self,
        n_estimators: int = 300,
        max_depth: int = 6,
        learning_rate: float = 0.05,
        subsample: float = 0.8,
        colsample_bytree: float = 0.8,
        random_state: int = 42,
    ):
        self.model = XGBClassifier(
            n_estimators=n_estimators,
            max_depth=max_depth,
            learning_rate=learning_rate,
            subsample=subsample,
            colsample_bytree=colsample_bytree,
            objective="multi:softprob",
            num_class=4,
            eval_metric="mlogloss",
            early_stopping_rounds=20,
            random_state=random_state,
            n_jobs=-1,
        )
        self._is_fitted = False
        self.feature_names_: Optional[List[str]] = None

    def fit(
        self,
        X_train: pd.DataFrame,
        y_train: pd.Series,
        X_val: Optional[pd.DataFrame] = None,
        y_val: Optional[pd.Series] = None,
        verbose: bool = True,
    ) -> "SeverityClassifier":
        self.feature_names_ = list(X_train.columns)
        eval_set = [(X_train, y_train)]
        if X_val is not None and y_val is not None:
            eval_set.append((X_val, y_val))

        self.model.fit(
            X_train, y_train,
            eval_set=eval_set,
            verbose=verbose,
        )
        self._is_fitted = True
        logger.info("SeverityClassifier training complete.")
        return self

    def predict(self, X: pd.DataFrame) -> np.ndarray:
        self._check_fitted()
        return self.model.predict(X)

    def predict_proba(self, X: pd.DataFrame) -> np.ndarray:
        self._check_fitted()
        return self.model.predict_proba(X)

    def predict_label(self, X: pd.DataFrame) -> List[str]:
        """Return human-readable severity labels."""
        preds = self.predict(X)
        return [SEVERITY_LABELS[int(p)] for p in preds]

    def get_feature_importance(self) -> pd.Series:
        self._check_fitted()
        return pd.Series(
            self.model.feature_importances_,
            index=self.feature_names_,
            name="importance",
        ).sort_values(ascending=False)

    def _check_fitted(self):
        if not self._is_fitted:
            raise RuntimeError("Model is not fitted. Call .fit() first.")


# ─────────────────────────────────────────────
# 2. Emergency Routing Model (Random Forest)
# ─────────────────────────────────────────────
class EmergencyRoutingModel:
    """
    Random Forest classifier that predicts the optimal hospital index
    for an incoming emergency case, factoring in:
      - Patient location & distance
      - Hospital capacity
      - Traffic density
      - Emergency type & severity
    """

    def __init__(
        self,
        n_estimators: int = 500,
        max_depth: int = 20,
        min_samples_split: int = 5,
        min_samples_leaf: int = 2,
        random_state: int = 42,
    ):
        self.model = RandomForestClassifier(
            n_estimators=n_estimators,
            max_depth=max_depth,
            min_samples_split=min_samples_split,
            min_samples_leaf=min_samples_leaf,
            class_weight="balanced",
            n_jobs=-1,
            random_state=random_state,
        )
        self._is_fitted = False
        self.feature_names_: Optional[List[str]] = None
        self.hospital_names: List[str] = HOSPITALS

    def fit(
        self,
        X_train: pd.DataFrame,
        y_train: pd.Series,
    ) -> "EmergencyRoutingModel":
        self.feature_names_ = list(X_train.columns)
        self.model.fit(X_train, y_train)
        self._is_fitted = True
        logger.info(f"EmergencyRoutingModel trained. OOB available: {self.model.oob_score_:.4f}" if hasattr(self.model, 'oob_score_') else "EmergencyRoutingModel trained.")
        return self

    def predict(self, X: pd.DataFrame) -> np.ndarray:
        self._check_fitted()
        return self.model.predict(X)

    def predict_hospital(self, X: pd.DataFrame) -> List[str]:
        """Return hospital names for predictions."""
        idxs = self.predict(X)
        return [self.hospital_names[int(i) % len(self.hospital_names)] for i in idxs]

    def predict_proba(self, X: pd.DataFrame) -> np.ndarray:
        self._check_fitted()
        return self.model.predict_proba(X)

    def rank_hospitals(self, X_single: pd.DataFrame) -> pd.Series:
        """
        For a single sample, return all hospitals ranked by probability.
        """
        self._check_fitted()
        proba = self.model.predict_proba(X_single)[0]
        classes = self.model.classes_
        return pd.Series(
            proba, index=[self.hospital_names[int(c) % len(self.hospital_names)] for c in classes]
        ).sort_values(ascending=False)

    def get_feature_importance(self) -> pd.Series:
        self._check_fitted()
        return pd.Series(
            self.model.feature_importances_,
            index=self.feature_names_,
            name="importance",
        ).sort_values(ascending=False)

    def _check_fitted(self):
        if not self._is_fitted:
            raise RuntimeError("Model is not fitted. Call .fit() first.")


# ─────────────────────────────────────────────
# 3. Hospital Selection Model (Gradient Boosting)
# ─────────────────────────────────────────────
class HospitalSelectionModel:
    """
    Gradient Boosting classifier that ranks hospitals considering:
      - Specialty match for the emergency type
      - Current bed availability
      - Real-time ETA (estimated time of arrival)
      - Historical success rates
    """

    def __init__(
        self,
        n_estimators: int = 200,
        learning_rate: float = 0.08,
        max_depth: int = 5,
        subsample: float = 0.85,
        random_state: int = 42,
    ):
        self.model = GradientBoostingClassifier(
            n_estimators=n_estimators,
            learning_rate=learning_rate,
            max_depth=max_depth,
            subsample=subsample,
            random_state=random_state,
        )
        self._is_fitted = False
        self.feature_names_: Optional[List[str]] = None

    def fit(
        self,
        X_train: pd.DataFrame,
        y_train: pd.Series,
    ) -> "HospitalSelectionModel":
        self.feature_names_ = list(X_train.columns)
        logger.info("Training HospitalSelectionModel (Gradient Boosting)...")
        self.model.fit(X_train, y_train)
        self._is_fitted = True
        logger.info("HospitalSelectionModel training complete.")
        return self

    def predict(self, X: pd.DataFrame) -> np.ndarray:
        self._check_fitted()
        return self.model.predict(X)

    def predict_proba(self, X: pd.DataFrame) -> np.ndarray:
        self._check_fitted()
        return self.model.predict_proba(X)

    def get_feature_importance(self) -> pd.Series:
        self._check_fitted()
        return pd.Series(
            self.model.feature_importances_,
            index=self.feature_names_,
            name="importance",
        ).sort_values(ascending=False)

    def _check_fitted(self):
        if not self._is_fitted:
            raise RuntimeError("Model is not fitted. Call .fit() first.")


# ─────────────────────────────────────────────
# 4. Outcome Prediction Model (XGBoost Regressor)
# ─────────────────────────────────────────────
class OutcomePredictionModel:
    """
    XGBoost regression model that predicts patient survival probability [0, 1].
    Accounts for:
      - Clinical severity
      - Distance and ETA to hospital
      - Time of day (staff availability proxy)
      - Weather conditions
      - Patient demographics
    """

    def __init__(
        self,
        n_estimators: int = 400,
        max_depth: int = 7,
        learning_rate: float = 0.04,
        subsample: float = 0.75,
        colsample_bytree: float = 0.75,
        reg_alpha: float = 0.1,
        reg_lambda: float = 1.0,
        random_state: int = 42,
    ):
        self.model = XGBRegressor(
            n_estimators=n_estimators,
            max_depth=max_depth,
            learning_rate=learning_rate,
            subsample=subsample,
            colsample_bytree=colsample_bytree,
            reg_alpha=reg_alpha,
            reg_lambda=reg_lambda,
            objective="reg:squarederror",
            eval_metric="rmse",
            early_stopping_rounds=30,
            random_state=random_state,
            n_jobs=-1,
        )
        self._is_fitted = False
        self.feature_names_: Optional[List[str]] = None

    def fit(
        self,
        X_train: pd.DataFrame,
        y_train: pd.Series,
        X_val: Optional[pd.DataFrame] = None,
        y_val: Optional[pd.Series] = None,
        verbose: bool = True,
    ) -> "OutcomePredictionModel":
        self.feature_names_ = list(X_train.columns)
        eval_set = [(X_train, y_train)]
        if X_val is not None and y_val is not None:
            eval_set.append((X_val, y_val))

        logger.info("Training OutcomePredictionModel (XGBoost Regressor)...")
        self.model.fit(
            X_train, y_train,
            eval_set=eval_set,
            verbose=verbose,
        )
        self._is_fitted = True
        logger.info("OutcomePredictionModel training complete.")
        return self

    def predict(self, X: pd.DataFrame) -> np.ndarray:
        self._check_fitted()
        raw = self.model.predict(X)
        return np.clip(raw, 0.0, 1.0)  # Ensure [0,1] bounds

    def predict_risk_level(self, X: pd.DataFrame) -> List[str]:
        """Convert survival probability to risk level string."""
        probs = self.predict(X)
        levels = []
        for p in probs:
            if p >= 0.80:
                levels.append("Low Risk")
            elif p >= 0.55:
                levels.append("Moderate Risk")
            elif p >= 0.35:
                levels.append("High Risk")
            else:
                levels.append("Critical Risk")
        return levels

    def get_feature_importance(self) -> pd.Series:
        self._check_fitted()
        return pd.Series(
            self.model.feature_importances_,
            index=self.feature_names_,
            name="importance",
        ).sort_values(ascending=False)

    def _check_fitted(self):
        if not self._is_fitted:
            raise RuntimeError("Model is not fitted. Call .fit() first.")

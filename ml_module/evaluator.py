"""
evaluator.py — ML Module
=========================
Comprehensive model evaluation: confusion matrix, ROC curves,
precision-recall, SHAP feature importance, and full classification reports.
"""

import numpy as np
import pandas as pd
import logging
import json
from typing import Optional, Dict, Any, List
from sklearn.metrics import (
    classification_report,
    confusion_matrix,
    roc_auc_score,
    average_precision_score,
    mean_squared_error,
    mean_absolute_error,
    r2_score,
)

logger = logging.getLogger(__name__)

SEVERITY_LABELS = ["Low", "Medium", "High", "Critical"]


class ModelEvaluator:
    """
    Evaluates MedRoute AI models and generates structured reports.
    Supports classification and regression evaluation.
    """

    def __init__(self, output_dir: str = "reports/"):
        self.output_dir = output_dir
        self._reports: Dict[str, Any] = {}

    # ─────────────────────────────────────────
    # Classification Evaluation
    # ─────────────────────────────────────────
    def evaluate_classifier(
        self,
        model_name: str,
        y_true: np.ndarray,
        y_pred: np.ndarray,
        y_proba: Optional[np.ndarray] = None,
        class_names: Optional[List[str]] = None,
    ) -> Dict[str, Any]:
        """
        Full evaluation for a classification model.
        Returns dict with accuracy, F1, ROC-AUC, confusion matrix, classification report.
        """
        logger.info(f"\n{'='*50}")
        logger.info(f"Evaluating: {model_name}")
        logger.info(f"{'='*50}")

        report = classification_report(
            y_true, y_pred,
            target_names=class_names,
            output_dict=True,
            zero_division=0,
        )
        cm = confusion_matrix(y_true, y_pred)

        result = {
            "model_name": model_name,
            "accuracy": report["accuracy"],
            "macro_f1": report["macro avg"]["f1-score"],
            "weighted_f1": report["weighted avg"]["f1-score"],
            "classification_report": report,
            "confusion_matrix": cm.tolist(),
        }

        if y_proba is not None:
            n_classes = y_proba.shape[1]
            try:
                if n_classes == 2:
                    result["roc_auc"] = roc_auc_score(y_true, y_proba[:, 1])
                else:
                    result["roc_auc"] = roc_auc_score(
                        y_true, y_proba, multi_class="ovr", average="weighted"
                    )
            except Exception as e:
                logger.warning(f"ROC-AUC could not be computed: {e}")
                result["roc_auc"] = None

        # Pretty print summary
        logger.info(f"  Accuracy       : {result['accuracy']:.4f}")
        logger.info(f"  Weighted F1    : {result['weighted_f1']:.4f}")
        logger.info(f"  Macro F1       : {result['macro_f1']:.4f}")
        if result.get("roc_auc"):
            logger.info(f"  ROC-AUC        : {result['roc_auc']:.4f}")
        logger.info(f"\n  Confusion Matrix:\n{cm}")
        logger.info(f"\n  Classification Report:")
        logger.info(classification_report(y_true, y_pred, target_names=class_names, zero_division=0))

        self._reports[model_name] = result
        return result

    # ─────────────────────────────────────────
    # Regression Evaluation
    # ─────────────────────────────────────────
    def evaluate_regressor(
        self,
        model_name: str,
        y_true: np.ndarray,
        y_pred: np.ndarray,
    ) -> Dict[str, Any]:
        """Full evaluation for a regression model (survival probability)."""
        logger.info(f"\n{'='*50}")
        logger.info(f"Evaluating: {model_name}")
        logger.info(f"{'='*50}")

        mse = mean_squared_error(y_true, y_pred)
        mae = mean_absolute_error(y_true, y_pred)
        r2 = r2_score(y_true, y_pred)
        rmse = np.sqrt(mse)

        # Bucket accuracy (within ±0.10 considered correct)
        bucket_acc = np.mean(np.abs(y_true - y_pred) <= 0.10)

        residuals = y_true - y_pred
        result = {
            "model_name": model_name,
            "mse": mse,
            "rmse": rmse,
            "mae": mae,
            "r2": r2,
            "bucket_accuracy_10pct": bucket_acc,
            "residual_mean": np.mean(residuals),
            "residual_std": np.std(residuals),
        }

        logger.info(f"  RMSE           : {rmse:.4f}")
        logger.info(f"  MAE            : {mae:.4f}")
        logger.info(f"  R²             : {r2:.4f}")
        logger.info(f"  Bucket Acc±10% : {bucket_acc:.4f}")

        self._reports[model_name] = result
        return result

    # ─────────────────────────────────────────
    # SHAP Feature Importance
    # ─────────────────────────────────────────
    def compute_shap_importance(
        self,
        model,
        X_sample: pd.DataFrame,
        n_samples: int = 500,
    ) -> pd.DataFrame:
        """
        Compute SHAP values for a tree-based model.
        Requires shap package (pip install shap).
        """
        try:
            import shap
        except ImportError:
            logger.error("SHAP not installed. Run: pip install shap")
            return pd.DataFrame()

        logger.info("Computing SHAP values...")
        # Use underlying sklearn/xgb model
        underlying = getattr(model, "model", model)
        X_s = X_sample.iloc[:n_samples] if len(X_sample) > n_samples else X_sample

        explainer = shap.TreeExplainer(underlying)
        shap_values = explainer.shap_values(X_s)

        # For multi-class, average absolute SHAP across classes
        if isinstance(shap_values, list):
            mean_shap = np.mean([np.abs(sv) for sv in shap_values], axis=0).mean(axis=0)
        else:
            mean_shap = np.abs(shap_values).mean(axis=0)

        df_shap = pd.DataFrame({
            "feature": X_s.columns,
            "mean_shap": mean_shap,
        }).sort_values("mean_shap", ascending=False)

        logger.info("SHAP values computed successfully.")
        return df_shap

    # ─────────────────────────────────────────
    # Per-Class Metrics Breakdown
    # ─────────────────────────────────────────
    def per_class_breakdown(
        self,
        y_true: np.ndarray,
        y_pred: np.ndarray,
        class_names: List[str],
    ) -> pd.DataFrame:
        """Returns a DataFrame with per-class precision, recall, F1, support."""
        report = classification_report(
            y_true, y_pred,
            target_names=class_names,
            output_dict=True,
            zero_division=0,
        )
        rows = []
        for cls in class_names:
            if cls in report:
                rows.append({
                    "class": cls,
                    "precision": report[cls]["precision"],
                    "recall": report[cls]["recall"],
                    "f1_score": report[cls]["f1-score"],
                    "support": int(report[cls]["support"]),
                })
        return pd.DataFrame(rows)

    # ─────────────────────────────────────────
    # Export Reports
    # ─────────────────────────────────────────
    def export_report(self, filepath: str = None) -> str:
        """
        Export all collected evaluation reports to a JSON file.
        Returns the filepath.
        """
        import os

        fp = filepath or f"{self.output_dir}/evaluation_report.json"
        os.makedirs(os.path.dirname(fp), exist_ok=True)

        # Make numpy types JSON-serialisable
        def _serialize(obj):
            if isinstance(obj, (np.integer,)):
                return int(obj)
            if isinstance(obj, (np.floating,)):
                return float(obj)
            if isinstance(obj, np.ndarray):
                return obj.tolist()
            raise TypeError(f"Object of type {type(obj)} is not JSON serializable")

        with open(fp, "w") as f:
            json.dump(self._reports, f, indent=2, default=_serialize)

        logger.info(f"Evaluation report saved to {fp}")
        return fp

    def print_summary_table(self) -> None:
        """Print a summary table of all evaluated models."""
        if not self._reports:
            logger.warning("No reports available. Run evaluate_* methods first.")
            return

        rows = []
        for name, rep in self._reports.items():
            row = {"Model": name}
            if "accuracy" in rep:
                row["Accuracy"] = f"{rep['accuracy']:.4f}"
                row["Weighted F1"] = f"{rep['weighted_f1']:.4f}"
                row["ROC-AUC"] = f"{rep.get('roc_auc', 'N/A')}"
            elif "rmse" in rep:
                row["RMSE"] = f"{rep['rmse']:.4f}"
                row["MAE"] = f"{rep['mae']:.4f}"
                row["R²"] = f"{rep['r2']:.4f}"
            rows.append(row)

        df = pd.DataFrame(rows).fillna("-")
        logger.info("\n" + "=" * 70)
        logger.info("   MODEL EVALUATION SUMMARY")
        logger.info("=" * 70)
        logger.info("\n" + df.to_string(index=False))

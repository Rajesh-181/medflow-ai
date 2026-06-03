"""
train_pipeline.py — ML Module
==============================
Entry-point script for the full MedRoute AI training pipeline.
Run:
    python -m ml_module.train_pipeline
    python ml_module/train_pipeline.py --samples 20000 --save-dir models/
"""

import argparse
import logging
import sys
import os

# Allow running as a script from project root
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from ml_module.data_loader import load_dataset
from ml_module.trainer import ModelTrainer
from ml_module.evaluator import ModelEvaluator
from ml_module.predictor import RealTimePredictor, EmergencyInput
from ml_module.utils import setup_logging

logger = logging.getLogger(__name__)


def parse_args():
    parser = argparse.ArgumentParser(description="MedRoute AI — ML Training Pipeline")
    parser.add_argument("--samples", type=int, default=15000, help="Synthetic dataset size")
    parser.add_argument("--save-dir", type=str, default="models/", help="Model save directory")
    parser.add_argument("--log-level", type=str, default="INFO")
    parser.add_argument("--csv", type=str, default=None, help="Path to real CSV dataset")
    parser.add_argument("--tune", action="store_true", help="Run hyperparameter tuning")
    return parser.parse_args()


def main():
    args = parse_args()
    setup_logging(args.log_level, log_file="logs/ml_training.log")

    logger.info("=" * 60)
    logger.info("   MedRoute AI — Machine Learning Training Pipeline")
    logger.info("=" * 60)

    # ── Step 1: Load Data ──────────────────
    logger.info(f"\n📂 Step 1: Loading dataset ({args.samples} samples)...")
    data = load_dataset(filepath=args.csv, n_samples=args.samples)
    logger.info(f"  Train: {len(data['X_train'])} | Val: {len(data['X_val'])} | Test: {len(data['X_test'])}")

    # ── Step 2: Train All Models ───────────
    logger.info("\n🏋️  Step 2: Training all models...")
    trainer = ModelTrainer(save_dir=args.save_dir, verbose=False)

    if args.tune:
        logger.info("  Running hyperparameter tuning (this may take a while)...")
        tune_result = trainer.tune_severity_classifier(data["X_train"], data["y_severity_train"])
        logger.info(f"  Best HP: {tune_result['best_params']}")

    results = trainer.train_all(data)

    # ── Step 3: Evaluate All Models ────────
    logger.info("\n📊 Step 3: Evaluating all models...")
    evaluator = ModelEvaluator(output_dir="reports/")

    severity_model = results["severity_classifier"]["model"]
    routing_model = results["routing_model"]["model"]
    hospital_model = results["hospital_selection"]["model"]
    outcome_model = results["outcome_predictor"]["model"]

    # Severity
    y_pred_sev = severity_model.predict(data["X_test"])
    y_proba_sev = severity_model.predict_proba(data["X_test"])
    evaluator.evaluate_classifier(
        "SeverityClassifier",
        data["y_severity_test"].values, y_pred_sev, y_proba_sev,
        class_names=["Low", "Medium", "High", "Critical"],
    )

    # Routing
    y_pred_route = routing_model.predict(data["X_test"])
    y_proba_route = routing_model.predict_proba(data["X_test"])
    evaluator.evaluate_classifier(
        "EmergencyRoutingModel",
        data["y_routing_test"].values, y_pred_route, y_proba_route,
    )

    # Outcome (regression)
    y_pred_out = outcome_model.predict(data["X_test"])
    evaluator.evaluate_regressor(
        "OutcomePredictionModel",
        data["y_survival_test"].values, y_pred_out,
    )

    evaluator.print_summary_table()
    report_path = evaluator.export_report("reports/evaluation_report.json")
    logger.info(f"\n  📁 Report saved → {report_path}")

    # ── Step 4: Demo Inference ─────────────
    logger.info("\n🔮 Step 4: Demo real-time inference...")
    predictor = RealTimePredictor()
    predictor.set_models(severity_model, routing_model, hospital_model, outcome_model)

    test_cases = [
        EmergencyInput(
            patient_age=68, severity_score=9.2, distance_km=3.5,
            hour_of_day=2, hospital_capacity=0.35, traffic_density=0.1,
            emergency_type="Cardiac Arrest", weather="Clear",
        ),
        EmergencyInput(
            patient_age=25, severity_score=4.1, distance_km=12.0,
            hour_of_day=14, hospital_capacity=0.80, traffic_density=0.7,
            emergency_type="Fracture", weather="Rain",
        ),
        EmergencyInput(
            patient_age=52, severity_score=7.8, distance_km=6.0,
            hour_of_day=22, hospital_capacity=0.50, traffic_density=0.3,
            emergency_type="Stroke", weather="Clear", is_weekend=1,
        ),
    ]

    for i, case in enumerate(test_cases, 1):
        result = predictor.predict(case)
        logger.info(f"\n--- Test Case {i} ---")
        logger.info(result.summary())

    logger.info("\n✅ Training pipeline complete.")


if __name__ == "__main__":
    main()

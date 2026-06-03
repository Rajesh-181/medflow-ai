"""
utils.py — ML Module
=====================
Model persistence, metadata management, and logging utilities.
"""

import os
import json
import pickle
import logging
from datetime import datetime
from typing import Any, Dict

logger = logging.getLogger(__name__)


def save_model(model: Any, save_dir: str, model_name: str) -> str:
    """
    Serialize a model to disk using pickle.
    Also writes a metadata JSON sidecar file.

    Returns: absolute path to saved model file.
    """
    os.makedirs(save_dir, exist_ok=True)
    model_path = os.path.join(save_dir, f"{model_name}.pkl")
    meta_path = os.path.join(save_dir, f"{model_name}_meta.json")

    with open(model_path, "wb") as f:
        pickle.dump(model, f)

    meta = get_model_metadata(model, model_name)
    with open(meta_path, "w") as f:
        json.dump(meta, f, indent=2)

    logger.info(f"Model saved → {model_path}")
    logger.info(f"Metadata  → {meta_path}")
    return model_path


def load_model(model_dir: str, model_name: str) -> Any:
    """
    Load a serialised model from disk.
    """
    model_path = os.path.join(model_dir, f"{model_name}.pkl")
    if not os.path.exists(model_path):
        raise FileNotFoundError(f"No model file found at: {model_path}")

    with open(model_path, "rb") as f:
        model = pickle.load(f)

    logger.info(f"Model loaded ← {model_path}")
    return model


def get_model_metadata(model: Any, model_name: str) -> Dict[str, Any]:
    """
    Build a metadata dictionary for a trained model.
    """
    meta = {
        "model_name": model_name,
        "model_class": type(model).__name__,
        "saved_at": datetime.utcnow().isoformat() + "Z",
        "is_fitted": getattr(model, "_is_fitted", "unknown"),
        "feature_names": getattr(model, "feature_names_", []),
    }

    # XGBoost / sklearn model params
    underlying = getattr(model, "model", None)
    if underlying is not None:
        try:
            meta["hyperparameters"] = underlying.get_params()
        except Exception:
            meta["hyperparameters"] = {}

    return meta


def setup_logging(log_level: str = "INFO", log_file: str = None) -> None:
    """Configure root logger for the ML module."""
    handlers = [logging.StreamHandler()]
    if log_file:
        os.makedirs(os.path.dirname(log_file), exist_ok=True)
        handlers.append(logging.FileHandler(log_file))

    logging.basicConfig(
        level=getattr(logging, log_level.upper(), logging.INFO),
        format="%(asctime)s [%(levelname)s] %(name)s — %(message)s",
        datefmt="%Y-%m-%d %H:%M:%S",
        handlers=handlers,
    )

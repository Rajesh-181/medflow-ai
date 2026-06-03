"""
symptom_analyzer.py — Gen AI Module
=====================================
Standalone symptom analysis agent with structured triage output.
"""

import json
import logging
from typing import Dict, Any, Optional
from .gemini_client import GeminiClient
from .prompts import PromptLibrary

logger = logging.getLogger(__name__)


class SymptomAnalyzer:
    """
    Analyses patient symptoms using Gemini to produce structured triage data.

    Usage:
        analyzer = SymptomAnalyzer(client)
        result = analyzer.analyze(
            symptoms="severe chest pain radiating to left arm, diaphoresis, nausea",
            patient_age=67,
            gender="Male",
        )
        print(result["severity"])  # → "Critical"
    """

    def __init__(self, client: GeminiClient):
        self.client = client

    def analyze(
        self,
        symptoms: str,
        patient_age: int,
        gender: str,
        additional_context: str = "",
    ) -> Dict[str, Any]:
        """
        Analyse symptoms and return structured triage assessment.

        Returns:
            {
                "differentials": [{"rank": 1, "condition": "...", "likelihood": "high"}],
                "severity": "Critical",
                "severity_rationale": "...",
                "immediate_actions": ["..."],
                "red_flags": ["..."]
            }
        """
        prompt = PromptLibrary.symptom_analysis(symptoms, patient_age, gender)
        if additional_context:
            prompt += f"\nAdditional Context: {additional_context}"

        raw = self.client.generate(prompt)

        try:
            cleaned = raw.strip().removeprefix("```json").removesuffix("```").strip()
            data = json.loads(cleaned)
        except json.JSONDecodeError:
            logger.warning("Could not parse symptom analysis JSON response.")
            data = {
                "differentials": [],
                "severity": "Unknown",
                "severity_rationale": raw,
                "immediate_actions": [],
                "red_flags": [],
                "parse_error": True,
            }

        logger.info(
            f"[SymptomAnalyzer] Patient {patient_age}y {gender} → "
            f"Severity: {data.get('severity', 'Unknown')} | "
            f"Top DX: {data['differentials'][0]['condition'] if data.get('differentials') else 'N/A'}"
        )
        return data

    def quick_triage(self, symptoms: str, patient_age: int) -> str:
        """
        Rapid triage — returns only severity label (Low/Medium/High/Critical).
        Optimised for low latency.
        """
        prompt = (
            f"Rapid triage: Patient aged {patient_age}. Symptoms: {symptoms}. "
            f"Respond with ONLY one word: Low, Medium, High, or Critical."
        )
        response = self.client.generate(prompt)
        severity = response.strip().split()[0].capitalize()
        if severity not in ("Low", "Medium", "High", "Critical"):
            severity = "Unknown"
        return severity

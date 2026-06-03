"""
treatment_planner.py — Gen AI Module
=======================================
Treatment planning agent that generates evidence-based emergency treatment protocols.
"""

import logging
from typing import Optional
from .gemini_client import GeminiClient
from .prompts import PromptLibrary

logger = logging.getLogger(__name__)


class TreatmentPlanner:
    """
    Generates structured treatment protocols for emergency cases using Gemini.
    """

    def __init__(self, client: GeminiClient):
        self.client = client

    def plan(
        self,
        diagnosis: str,
        severity: str,
        patient_age: int,
        allergies: str = "",
        current_medications: str = "",
    ) -> str:
        """
        Generate a full emergency treatment plan.

        Returns formatted text with:
          - Immediate interventions
          - Pharmacological protocol (with dosages)
          - Monitoring parameters
          - Specialist referral list
          - Disposition plan
        """
        prompt = PromptLibrary.treatment_plan(
            diagnosis=diagnosis,
            severity=severity,
            patient_age=patient_age,
            allergies=allergies,
            current_medications=current_medications,
        )
        logger.info(f"[TreatmentPlanner] Generating plan for: {diagnosis} ({severity})")
        plan = self.client.generate(prompt)
        logger.info(f"[TreatmentPlanner] Plan generated ({len(plan)} chars)")
        return plan

    def drug_interaction_check(
        self,
        medications: list,
        new_drug: str,
        patient_age: int,
        conditions: str = "",
    ) -> str:
        """Check for drug-drug interactions and contraindications."""
        meds_str = ", ".join(medications)
        prompt = f"""You are a clinical pharmacist AI.

Patient Age: {patient_age}
Current Medications: {meds_str}
Proposed New Drug: {new_drug}
Medical Conditions: {conditions or "Not specified"}

Perform a drug interaction check:
1. List any interactions between {new_drug} and current medications (severity: major/moderate/minor).
2. Identify any contraindications based on age or medical conditions.
3. Suggest alternatives if {new_drug} is contraindicated.
4. Provide recommended dose adjustment if applicable.

Format as a structured report.
"""
        return self.client.generate(prompt)

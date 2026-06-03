"""
compliance_checker.py — Gen AI Module
========================================
Medical protocol compliance audit agent.
"""

import json
import logging
from typing import Dict, Any
from .gemini_client import GeminiClient
from .prompts import PromptLibrary

logger = logging.getLogger(__name__)


class ComplianceChecker:
    """
    Validates emergency treatment plans against hospital protocols using Gemini.

    Returns structured compliance reports with PASS / WARNINGS / FAIL ratings.
    """

    PROTOCOLS = {
        "chennai_ems_v2": """
        CHENNAI EMERGENCY MEDICAL SERVICES — Standard Protocols v2.4:
        1. Cardiac: 12-lead ECG within 10 minutes; aspirin 325mg unless allergic.
        2. Stroke: CT scan within 25 minutes; NIH stroke scale documented.
        3. Sepsis: Lactate + blood cultures before antibiotics; IV fluids 30ml/kg.
        4. Trauma: ATLS protocol; C-spine immobilisation until cleared.
        5. Paediatric: Weight-based dosing mandatory; Broselow tape required.
        6. Opioids: Naloxone 0.4mg IM must be available before administration.
        7. All procedures: verbal consent documented in emergency situations.
        8. Allergies must be checked and documented before any pharmacological intervention.
        """,
    }

    def __init__(self, client: GeminiClient, protocol_key: str = "chennai_ems_v2"):
        self.client = client
        self.protocol = self.PROTOCOLS.get(protocol_key, "")

    def check(
        self,
        treatment_plan: str,
        patient_conditions: str,
        additional_protocol: str = "",
    ) -> Dict[str, Any]:
        """
        Run compliance audit on a treatment plan.

        Returns:
            {
                "compliance_rating": "PASS|WARNINGS|FAIL",
                "issues": [{"severity": "...", "description": "...", "corrective_action": "..."}],
                "summary": "..."
            }
        """
        protocol = self.protocol
        if additional_protocol:
            protocol += f"\nAdditional Guidelines:\n{additional_protocol}"

        prompt = PromptLibrary.compliance_check(
            treatment_plan=treatment_plan,
            hospital_protocols=protocol,
            patient_conditions=patient_conditions,
        )

        logger.info("[ComplianceChecker] Running compliance audit...")
        raw = self.client.generate(prompt)

        try:
            cleaned = raw.strip().removeprefix("```json").removesuffix("```").strip()
            result = json.loads(cleaned)
        except json.JSONDecodeError:
            result = {
                "compliance_rating": "UNKNOWN",
                "issues": [],
                "summary": raw,
                "parse_error": True,
            }

        rating = result.get("compliance_rating", "UNKNOWN")
        issues = result.get("issues", [])
        critical = sum(1 for i in issues if i.get("severity") == "critical")
        logger.info(f"[ComplianceChecker] Rating: {rating} | Issues: {len(issues)} ({critical} critical)")
        return result

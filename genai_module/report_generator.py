"""
report_generator.py — Gen AI Module
======================================
Generates formal Emergency Medical Reports (EMRs), analytics summaries,
and shift reports using Gemini.
"""

import logging
import os
from datetime import datetime
from typing import Dict, Any, Optional

from .gemini_client import GeminiClient
from .prompts import PromptLibrary

logger = logging.getLogger(__name__)


class ReportGenerator:
    """
    Generates structured medical documents using Gemini.

    Report Types:
      - Emergency Medical Report (EMR)
      - Daily Operations Summary
      - Hospital Capacity Advisory
      - Incident Post-mortem Report
    """

    def __init__(self, client: GeminiClient, output_dir: str = "reports/genai/"):
        self.client = client
        self.output_dir = output_dir
        os.makedirs(output_dir, exist_ok=True)

    def generate_emr(
        self,
        patient_name: str,
        age: int,
        emergency_type: str,
        severity: str,
        hospital: str,
        eta_minutes: int,
        vitals: Dict[str, str],
        incident_notes: str,
        save: bool = True,
    ) -> str:
        """Generate a formal EMR document and optionally save it."""
        logger.info(f"[ReportGenerator] Generating EMR for {patient_name}...")
        prompt = PromptLibrary.generate_emergency_report(
            patient_name=patient_name,
            age=age,
            emergency_type=emergency_type,
            severity=severity,
            hospital=hospital,
            eta_minutes=eta_minutes,
            vitals=vitals,
            incident_notes=incident_notes,
        )
        report = self.client.generate(prompt)

        if save:
            filename = f"EMR_{patient_name.replace(' ', '_')}_{datetime.now().strftime('%Y%m%d_%H%M%S')}.txt"
            self._save(report, filename)

        return report

    def generate_daily_summary(
        self,
        date: str,
        total_emergencies: int,
        by_type: Dict[str, int],
        avg_response_min: float,
        hospital_loads: Dict[str, str],
        critical_incidents: int,
    ) -> str:
        """Generate a daily operations summary report."""
        type_str = "\n".join([f"  - {k}: {v}" for k, v in by_type.items()])
        load_str = "\n".join([f"  - {k}: {v}" for k, v in hospital_loads.items()])
        prompt = f"""You are a medical operations analyst for Chennai Emergency Services.

Date: {date}
Total Emergencies: {total_emergencies}
Critical Incidents: {critical_incidents}
Average Response Time: {avg_response_min:.1f} minutes

Breakdown by Type:
{type_str}

Hospital Load Status:
{load_str}

Generate a concise daily operations summary report (max 300 words) including:
1. Executive Summary
2. Key Performance Indicators
3. Notable Incidents
4. System Bottlenecks Identified
5. Recommendations for Next Shift

Use bullet points for sections 2-5.
"""
        logger.info(f"[ReportGenerator] Generating daily summary for {date}...")
        report = self.client.generate(prompt)
        self._save(report, f"DailySummary_{date}.txt")
        return report

    def generate_hospital_advisory(
        self,
        hospital_name: str,
        current_load: str,
        available_beds: int,
        incoming: int,
        specialists: str,
    ) -> str:
        """Generate a hospital resource advisory."""
        prompt = PromptLibrary.resource_advisory(
            hospital_name=hospital_name,
            current_load=current_load,
            available_beds=available_beds,
            incoming_emergencies=incoming,
            specialist_availability=specialists,
        )
        return self.client.generate(prompt)

    def _save(self, content: str, filename: str) -> str:
        filepath = os.path.join(self.output_dir, filename)
        with open(filepath, "w", encoding="utf-8") as f:
            f.write(content)
        logger.info(f"[ReportGenerator] Saved → {filepath}")
        return filepath

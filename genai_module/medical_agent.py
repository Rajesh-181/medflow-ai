"""
medical_agent.py — Gen AI Module
===================================
A multi-turn agentic system that orchestrates all Gen AI tasks:
Symptom → Diagnosis → Treatment → Compliance → Follow-up
"""

import logging
import json
from typing import Optional, Dict, Any, List
from dataclasses import dataclass, field

from .gemini_client import GeminiClient
from .prompts import PromptLibrary

logger = logging.getLogger(__name__)


@dataclass
class PatientCase:
    """Represents a complete patient emergency case flowing through the pipeline."""
    patient_id: str
    patient_name: str
    age: int
    gender: str
    symptoms: str
    allergies: str = ""
    current_medications: str = ""
    vitals: Dict[str, str] = field(default_factory=dict)
    incident_notes: str = ""

    # Filled in as pipeline runs
    diagnosis: Optional[str] = None
    severity: Optional[str] = None
    differentials: Optional[List[Dict]] = None
    treatment_plan: Optional[str] = None
    compliance_report: Optional[Dict] = None
    followup_plan: Optional[str] = None
    assigned_hospital: Optional[str] = None
    eta_minutes: Optional[int] = None


class MedicalAgent:
    """
    Multi-agent orchestrator for the MedRoute Gen AI pipeline.

    Agents:
      1. SymptomAnalyzer    → triage and differential diagnosis
      2. DiagnosisAgent     → confirm diagnosis from differentials
      3. TreatmentPlanner   → build treatment protocol
      4. ComplianceChecker  → validate against hospital guidelines
      5. FollowUpAgent      → generate post-discharge plan

    Usage:
        client = GeminiClient(api_key="...")
        agent = MedicalAgent(client)
        result = agent.run_full_pipeline(case)
    """

    HOSPITAL_PROTOCOLS = """
    CHENNAI EMERGENCY NETWORK — Standard Protocols v2.4:
    1. All cardiac emergencies require 12-lead ECG within 10 minutes.
    2. Stroke protocol: CT scan within 25 minutes of arrival (door-to-CT).
    3. Sepsis: blood cultures before antibiotic initiation.
    4. Trauma: ATLS primary survey before secondary survey.
    5. All opioid administration requires naloxone availability.
    6. Diabetic emergencies: glucose check before insulin administration.
    7. Consent required for all invasive procedures (verbal in emergencies).
    """

    def __init__(self, client: GeminiClient):
        self.client = client
        self._pipeline_log: List[Dict[str, Any]] = []

    # ─────────────────────────────────────────
    # Full Pipeline
    # ─────────────────────────────────────────
    def run_full_pipeline(self, case: PatientCase) -> PatientCase:
        """
        Run all five agents sequentially for a patient case.
        Returns the updated PatientCase with all fields populated.
        """
        logger.info(f"[Agent Pipeline] Starting for patient: {case.patient_id}")

        # Agent 1: Symptom Analysis
        sev_data = self.analyze_symptoms(case)
        case.severity = sev_data.get("severity", "Unknown")
        case.differentials = sev_data.get("differentials", [])
        case.diagnosis = case.differentials[0]["condition"] if case.differentials else "Unknown"

        # Agent 2: Treatment Planning
        case.treatment_plan = self.plan_treatment(case)

        # Agent 3: Compliance Check
        case.compliance_report = self.check_compliance(case)

        # Agent 4: Follow-up Planning
        case.followup_plan = self.generate_followup(case)

        logger.info(f"[Agent Pipeline] Complete for patient: {case.patient_id}")
        return case

    # ─────────────────────────────────────────
    # Agent 1: Symptom Analysis
    # ─────────────────────────────────────────
    def analyze_symptoms(self, case: PatientCase) -> Dict[str, Any]:
        """
        Analyse symptoms and return structured triage data.
        """
        logger.info(f"  [Agent 1] Analyzing symptoms for {case.patient_name}...")
        prompt = PromptLibrary.symptom_analysis(
            symptoms=case.symptoms,
            patient_age=case.age,
            gender=case.gender,
        )
        raw = self.client.generate(prompt)
        self._log_step("symptom_analysis", prompt, raw)

        try:
            # Strip markdown code fences if present
            cleaned = raw.strip().removeprefix("```json").removesuffix("```").strip()
            data = json.loads(cleaned)
        except json.JSONDecodeError:
            logger.warning("Could not parse symptom analysis JSON. Using raw text.")
            data = {"raw_response": raw, "severity": "Unknown", "differentials": []}

        logger.info(f"  [Agent 1] Severity: {data.get('severity', 'Unknown')}")
        return data

    # ─────────────────────────────────────────
    # Agent 2: Treatment Planning
    # ─────────────────────────────────────────
    def plan_treatment(self, case: PatientCase) -> str:
        """Generate an emergency treatment plan."""
        logger.info(f"  [Agent 2] Planning treatment for: {case.diagnosis}...")
        prompt = PromptLibrary.treatment_plan(
            diagnosis=case.diagnosis,
            severity=case.severity,
            patient_age=case.age,
            allergies=case.allergies,
            current_medications=case.current_medications,
        )
        plan = self.client.generate(prompt)
        self._log_step("treatment_planning", prompt, plan)
        logger.info("  [Agent 2] Treatment plan generated.")
        return plan

    # ─────────────────────────────────────────
    # Agent 3: Compliance Check
    # ─────────────────────────────────────────
    def check_compliance(self, case: PatientCase) -> Dict[str, Any]:
        """Validate treatment plan against hospital protocols."""
        logger.info(f"  [Agent 3] Running compliance check...")
        prompt = PromptLibrary.compliance_check(
            treatment_plan=case.treatment_plan,
            hospital_protocols=self.HOSPITAL_PROTOCOLS,
            patient_conditions=f"Age: {case.age}, Allergies: {case.allergies}, Medications: {case.current_medications}",
        )
        raw = self.client.generate(prompt)
        self._log_step("compliance_check", prompt, raw)

        try:
            cleaned = raw.strip().removeprefix("```json").removesuffix("```").strip()
            report = json.loads(cleaned)
        except json.JSONDecodeError:
            report = {"compliance_rating": "UNKNOWN", "raw_response": raw}

        logger.info(f"  [Agent 3] Compliance: {report.get('compliance_rating', 'UNKNOWN')}")
        return report

    # ─────────────────────────────────────────
    # Agent 4: Follow-up Planning
    # ─────────────────────────────────────────
    def generate_followup(self, case: PatientCase) -> str:
        """Generate a post-discharge follow-up plan."""
        logger.info(f"  [Agent 4] Generating follow-up plan...")
        import datetime
        discharge_date = datetime.date.today().isoformat()
        prompt = PromptLibrary.followup_plan(
            patient_name=case.patient_name,
            diagnosis=case.diagnosis,
            treatment_received=case.treatment_plan[:300] if case.treatment_plan else "N/A",
            discharge_date=discharge_date,
        )
        plan = self.client.generate(prompt)
        self._log_step("followup_planning", prompt, plan)
        logger.info("  [Agent 4] Follow-up plan generated.")
        return plan

    # ─────────────────────────────────────────
    # Emergency Report Generation
    # ─────────────────────────────────────────
    def generate_emr(self, case: PatientCase) -> str:
        """Generate a formal Emergency Medical Report (EMR)."""
        logger.info(f"  [EMR] Generating report for {case.patient_name}...")
        prompt = PromptLibrary.generate_emergency_report(
            patient_name=case.patient_name,
            age=case.age,
            emergency_type=case.diagnosis or "Unknown",
            severity=case.severity or "Unknown",
            hospital=case.assigned_hospital or "TBD",
            eta_minutes=case.eta_minutes or 0,
            vitals=case.vitals,
            incident_notes=case.incident_notes,
        )
        report = self.client.generate(prompt)
        self._log_step("emr_generation", prompt, report)
        return report

    # ─────────────────────────────────────────
    # Chat Interface
    # ─────────────────────────────────────────
    def start_medical_chat(self, session_id: str) -> None:
        """Start an interactive medical AI chat session."""
        system_instruction = (
            "You are MedRoute AI, a clinical decision-support assistant for "
            "the Chennai Emergency Medical Services. You help paramedics, nurses, "
            "and doctors with triage decisions, treatment planning, and routing. "
            "Always prioritise patient safety. Never provide definitive diagnoses — "
            "only clinical support. If unsure, recommend immediate specialist consultation."
        )
        self.client.start_chat(session_id, system_instruction)

    def chat(self, session_id: str, message: str) -> str:
        """Send a message to the medical chat assistant."""
        return self.client.chat(session_id, message)

    # ─────────────────────────────────────────
    # Routing Explanation
    # ─────────────────────────────────────────
    def explain_routing(
        self,
        patient_info: str,
        selected_hospital: str,
        alternatives: List[str],
        ml_confidence: float,
    ) -> str:
        prompt = PromptLibrary.routing_explanation(
            patient_info=patient_info,
            selected_hospital=selected_hospital,
            alternatives=alternatives,
            ml_confidence=ml_confidence,
        )
        return self.client.generate(prompt)

    # ─────────────────────────────────────────
    # Internal helpers
    # ─────────────────────────────────────────
    def _log_step(self, step: str, prompt: str, response: str) -> None:
        self._pipeline_log.append({
            "step": step,
            "prompt_snippet": prompt[:200] + "...",
            "response_snippet": response[:200] + "...",
        })

    def get_pipeline_log(self) -> List[Dict[str, Any]]:
        return self._pipeline_log

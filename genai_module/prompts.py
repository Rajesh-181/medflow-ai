"""
prompts.py — Gen AI Module
============================
Centralised prompt library for all MedRoute AI generative tasks.
Prompts use f-string templates for dynamic slot filling.
"""

from typing import Dict


class PromptLibrary:
    """
    Curated, medically-informed prompt templates for MedRoute AI.
    All prompts are crafted for safety, clinical accuracy, and conciseness.
    """

    # ─────────────────────────────────────────
    # Symptom Analysis
    # ─────────────────────────────────────────
    @staticmethod
    def symptom_analysis(symptoms: str, patient_age: int, gender: str) -> str:
        return f"""You are a clinical decision-support AI for emergency triage.

Patient Profile:
  - Age: {patient_age} years
  - Gender: {gender}
  - Reported Symptoms: {symptoms}

Your task:
1. Identify the most likely emergency condition (top 3 differentials, ranked).
2. Assess severity: Low / Medium / High / Critical — with justification.
3. List immediate clinical actions required before hospital arrival.
4. Flag any red flags or life-threatening signs.

Respond in structured JSON:
{{
  "differentials": [{{"rank": 1, "condition": "...", "likelihood": "high|medium|low"}}],
  "severity": "Low|Medium|High|Critical",
  "severity_rationale": "...",
  "immediate_actions": ["...", "..."],
  "red_flags": ["...", "..."]
}}
"""

    # ─────────────────────────────────────────
    # Emergency Report Generation
    # ─────────────────────────────────────────
    @staticmethod
    def generate_emergency_report(
        patient_name: str,
        age: int,
        emergency_type: str,
        severity: str,
        hospital: str,
        eta_minutes: int,
        vitals: Dict[str, str],
        incident_notes: str,
    ) -> str:
        vitals_str = "\n".join([f"  - {k}: {v}" for k, v in vitals.items()])
        return f"""You are a medical documentation assistant for Chennai Emergency Services.

Generate a formal, concise Emergency Medical Report (EMR) in plain text format.

Patient: {patient_name}, {age} years old
Emergency Type: {emergency_type}
Severity: {severity}
Assigned Hospital: {hospital}
ETA: {eta_minutes} minutes

Vitals:
{vitals_str}

Incident Notes: {incident_notes}

The report must include:
1. Patient Identification & Emergency Summary
2. Clinical Presentation & Vitals
3. Triage Assessment
4. Pre-hospital Interventions Recommended
5. Receiving Hospital Notification Notes
6. Timestamp and Reporting Unit

Use professional medical language. Keep it under 400 words.
"""

    # ─────────────────────────────────────────
    # Treatment Planning
    # ─────────────────────────────────────────
    @staticmethod
    def treatment_plan(
        diagnosis: str,
        severity: str,
        patient_age: int,
        allergies: str,
        current_medications: str,
    ) -> str:
        return f"""You are a clinical AI assistant supporting emergency physicians.

Diagnosis: {diagnosis}
Severity: {severity}
Patient Age: {patient_age} years
Known Allergies: {allergies or 'None reported'}
Current Medications: {current_medications or 'None reported'}

Generate a structured emergency treatment plan:
1. Immediate Interventions (first 10 minutes)
2. Pharmacological Management (with dosages, routes, contraindications)
3. Monitoring Parameters
4. Specialist Referrals Required
5. Disposition Plan (ICU / Ward / Discharge)

Note any drug interactions with current medications.
Format as numbered lists. Be specific and clinically precise.
"""

    # ─────────────────────────────────────────
    # Compliance Checking
    # ─────────────────────────────────────────
    @staticmethod
    def compliance_check(
        treatment_plan: str,
        hospital_protocols: str,
        patient_conditions: str,
    ) -> str:
        return f"""You are a medical compliance officer AI reviewing emergency treatment plans.

Treatment Plan:
{treatment_plan}

Hospital Protocols / Guidelines:
{hospital_protocols}

Patient Conditions & Contraindications:
{patient_conditions}

Perform a compliance review:
1. Identify any violations of hospital protocols or clinical guidelines.
2. Flag contraindicated medications or procedures.
3. Check for missing mandatory steps (consent, monitoring, documentation).
4. Rate overall compliance: PASS / WARNINGS / FAIL
5. Provide specific corrective actions for each issue found.

Respond in JSON:
{{
  "compliance_rating": "PASS|WARNINGS|FAIL",
  "issues": [{{"severity": "critical|warning|info", "description": "...", "corrective_action": "..."}}],
  "summary": "..."
}}
"""

    # ─────────────────────────────────────────
    # Follow-up Planning
    # ─────────────────────────────────────────
    @staticmethod
    def followup_plan(
        patient_name: str,
        diagnosis: str,
        treatment_received: str,
        discharge_date: str,
    ) -> str:
        return f"""You are an AI follow-up coordinator for MedRoute Emergency Services.

Patient: {patient_name}
Diagnosis: {diagnosis}
Treatment Received: {treatment_received}
Discharge Date: {discharge_date}

Generate a personalised post-discharge follow-up plan:
1. Follow-up appointments (when, which specialties)
2. Medication schedule & compliance reminders
3. Warning signs that require immediate return to ER
4. Dietary and activity restrictions
5. Rehabilitation or physiotherapy recommendations
6. Patient education points (plain language)

Make the plan patient-friendly and actionable.
"""

    # ─────────────────────────────────────────
    # Hospital Resource Advisory
    # ─────────────────────────────────────────
    @staticmethod
    def resource_advisory(
        hospital_name: str,
        current_load: str,
        available_beds: int,
        incoming_emergencies: int,
        specialist_availability: str,
    ) -> str:
        return f"""You are an AI hospital resource advisor for Chennai Emergency Network.

Hospital: {hospital_name}
Current Load: {current_load}
Available Beds: {available_beds}
Incoming Emergencies (next 2 hrs): {incoming_emergencies}
Specialist Availability: {specialist_availability}

Provide:
1. Capacity risk assessment (Green / Yellow / Red)
2. Recommended actions to optimise capacity
3. Surge protocol trigger recommendation (Yes/No with rationale)
4. Suggested diversion routing for overflow cases

Be concise. Use bullet points.
"""

    # ─────────────────────────────────────────
    # Routing Explanation
    # ─────────────────────────────────────────
    @staticmethod
    def routing_explanation(
        patient_info: str,
        selected_hospital: str,
        alternatives: list,
        ml_confidence: float,
    ) -> str:
        alt_str = "\n".join([f"  - {h}" for h in alternatives])
        return f"""Explain the following AI routing decision to a paramedic in plain language:

Patient: {patient_info}
Selected Hospital: {selected_hospital}
Alternative Hospitals Considered:
{alt_str}
AI Confidence: {ml_confidence:.1%}

Explain in 3–4 sentences why this hospital was selected, what factors were considered
(distance, capacity, specialisation, traffic), and why alternatives were ranked lower.
Use simple, clear language suitable for an emergency responder.
"""

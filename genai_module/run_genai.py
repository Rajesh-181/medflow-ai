"""
run_genai.py — Gen AI Module
==============================
Entry-point script to demonstrate the MedRoute Gen AI pipeline.
Run:
    python genai_module/run_genai.py --api-key YOUR_KEY
    # or set GEMINI_API_KEY environment variable
"""

import argparse
import logging
import sys
import os

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from genai_module.gemini_client import GeminiClient
from genai_module.medical_agent import MedicalAgent, PatientCase
from genai_module.report_generator import ReportGenerator

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s — %(message)s",
    datefmt="%H:%M:%S",
)
logger = logging.getLogger(__name__)


def parse_args():
    parser = argparse.ArgumentParser(description="MedRoute Gen AI Demo")
    parser.add_argument("--api-key", type=str, default=None, help="Gemini API Key")
    parser.add_argument("--model", type=str, default="gemini-1.5-flash")
    parser.add_argument("--demo", choices=["pipeline", "chat", "report", "all"], default="all")
    return parser.parse_args()


def demo_pipeline(agent: MedicalAgent):
    """Run the full 5-agent pipeline on a sample patient."""
    logger.info("\n" + "="*60)
    logger.info("  DEMO: Full Multi-Agent Medical Pipeline")
    logger.info("="*60)

    case = PatientCase(
        patient_id="PT-2024-001",
        patient_name="Ravi Kumar",
        age=68,
        gender="Male",
        symptoms=(
            "Sudden severe chest pain radiating to the left arm and jaw, "
            "diaphoresis, nausea, shortness of breath. Onset 20 minutes ago."
        ),
        allergies="Penicillin",
        current_medications="Metformin 500mg, Amlodipine 5mg",
        vitals={"BP": "160/100 mmHg", "HR": "108 bpm", "SpO2": "94%", "RR": "22/min", "Temp": "37.1°C"},
        incident_notes="Patient collapsed at home. Wife performed CPR for 3 min before EMS arrival.",
        assigned_hospital="Apollo Chennai",
        eta_minutes=8,
    )

    result = agent.run_full_pipeline(case)

    print("\n" + "="*60)
    print("  PIPELINE RESULTS")
    print("="*60)
    print(f"\n  Patient        : {result.patient_name}, {result.age}y {result.gender}")
    print(f"  Diagnosis      : {result.diagnosis}")
    print(f"  Severity       : {result.severity}")
    print(f"\n  Compliance     : {result.compliance_report.get('compliance_rating', 'N/A')}")

    if result.compliance_report.get("issues"):
        for issue in result.compliance_report["issues"][:3]:
            print(f"    [{issue.get('severity','?').upper()}] {issue.get('description','')}")

    print(f"\n  Treatment Plan Preview:")
    if result.treatment_plan:
        print("  " + result.treatment_plan[:400] + "...")

    print(f"\n  Follow-up Plan Preview:")
    if result.followup_plan:
        print("  " + result.followup_plan[:300] + "...")


def demo_chat(agent: MedicalAgent):
    """Interactive medical chat demo."""
    logger.info("\n" + "="*60)
    logger.info("  DEMO: Medical AI Chat")
    logger.info("="*60)

    session_id = "demo_chat_001"
    agent.start_medical_chat(session_id)

    questions = [
        "What are the initial steps for managing a suspected STEMI in a 65-year-old?",
        "What is the maximum dose of morphine for acute pain in an elderly patient?",
        "When should we consider thrombolysis over PCI for STEMI?",
    ]

    for q in questions:
        print(f"\n  Q: {q}")
        answer = agent.chat(session_id, q)
        print(f"  A: {answer[:400]}...")


def demo_report(agent: MedicalAgent, client: GeminiClient):
    """EMR generation demo."""
    logger.info("\n" + "="*60)
    logger.info("  DEMO: Emergency Medical Report Generation")
    logger.info("="*60)

    gen = ReportGenerator(client)
    report = gen.generate_emr(
        patient_name="Priya Sharma",
        age=42,
        emergency_type="Stroke",
        severity="High",
        hospital="Fortis Malar",
        eta_minutes=11,
        vitals={"BP": "185/110 mmHg", "HR": "92 bpm", "SpO2": "96%", "GCS": "13"},
        incident_notes="Sudden onset left-sided weakness and slurred speech at office.",
        save=True,
    )

    print("\n  === GENERATED EMR ===")
    print(report)


def main():
    args = parse_args()

    api_key = args.api_key or os.environ.get("GEMINI_API_KEY")
    if not api_key:
        logger.error("No Gemini API key provided. Set GEMINI_API_KEY or use --api-key.")
        sys.exit(1)

    client = GeminiClient(api_key=api_key, model_name=args.model)
    agent = MedicalAgent(client)

    if args.demo in ("pipeline", "all"):
        demo_pipeline(agent)

    if args.demo in ("chat", "all"):
        demo_chat(agent)

    if args.demo in ("report", "all"):
        demo_report(agent, client)


if __name__ == "__main__":
    main()

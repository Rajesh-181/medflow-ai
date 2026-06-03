"""
MedRoute AI - Generative AI Module
====================================
Integrates Google Gemini for medical report generation, symptom analysis,
treatment recommendations, compliance checking, and follow-up planning.
"""

from .gemini_client import GeminiClient
from .medical_agent import MedicalAgent
from .report_generator import ReportGenerator
from .symptom_analyzer import SymptomAnalyzer
from .treatment_planner import TreatmentPlanner
from .compliance_checker import ComplianceChecker
from .prompts import PromptLibrary

__version__ = "1.0.0"
__all__ = [
    "GeminiClient",
    "MedicalAgent",
    "ReportGenerator",
    "SymptomAnalyzer",
    "TreatmentPlanner",
    "ComplianceChecker",
    "PromptLibrary",
]

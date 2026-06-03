"""
gemini_client.py — Gen AI Module
===================================
Wraps Google Gemini API (google-generativeai) for MedRoute AI use cases.
Handles: model initialization, rate limiting, retry logic, safety settings.
"""

import logging
import time
import os
from typing import Optional, Dict, Any, List, Generator

try:
    import google.generativeai as genai
    from google.generativeai.types import GenerationConfig, HarmCategory, HarmBlockThreshold
    GEMINI_AVAILABLE = True
except ImportError:
    GEMINI_AVAILABLE = False

logger = logging.getLogger(__name__)

DEFAULT_GENERATION_CONFIG = {
    "temperature": 0.7,
    "top_p": 0.85,
    "top_k": 40,
    "max_output_tokens": 2048,
}

SAFETY_SETTINGS = {
    "HARM_CATEGORY_HARASSMENT": "BLOCK_NONE",
    "HARM_CATEGORY_HATE_SPEECH": "BLOCK_NONE",
    "HARM_CATEGORY_SEXUALLY_EXPLICIT": "BLOCK_NONE",
    "HARM_CATEGORY_DANGEROUS_CONTENT": "BLOCK_MEDIUM_AND_ABOVE",
}


class GeminiClient:
    """
    Thin wrapper around the Gemini generative AI API.

    Supports:
      - Text generation (generate)
      - Streaming generation (stream)
      - Multi-turn chat sessions
      - Configurable safety & generation params
      - Auto-retry with exponential back-off

    Usage:
        client = GeminiClient(api_key="YOUR_KEY")
        response = client.generate("Summarise this emergency report: ...")
    """

    def __init__(
        self,
        api_key: Optional[str] = None,
        model_name: str = "gemini-1.5-pro",
        generation_config: Optional[Dict[str, Any]] = None,
        max_retries: int = 3,
        retry_delay: float = 2.0,
    ):
        if not GEMINI_AVAILABLE:
            raise ImportError(
                "google-generativeai is not installed. "
                "Run: pip install google-generativeai"
            )

        self.api_key = api_key or os.environ.get("GEMINI_API_KEY")
        if not self.api_key:
            raise ValueError(
                "Gemini API key required. Pass api_key= or set GEMINI_API_KEY env var."
            )

        self.model_name = model_name
        self.max_retries = max_retries
        self.retry_delay = retry_delay

        genai.configure(api_key=self.api_key)

        gen_config = {**DEFAULT_GENERATION_CONFIG, **(generation_config or {})}
        self._generation_config = GenerationConfig(**gen_config)

        self._model = genai.GenerativeModel(
            model_name=model_name,
            generation_config=self._generation_config,
        )
        self._chat_sessions: Dict[str, Any] = {}

        logger.info(f"GeminiClient initialized | model={model_name}")

    # ─────────────────────────────────────────
    # Single-shot Text Generation
    # ─────────────────────────────────────────
    def generate(self, prompt: str, **kwargs) -> str:
        """
        Generate text for a single prompt with retry logic.
        Returns the response text.
        """
        for attempt in range(1, self.max_retries + 1):
            try:
                response = self._model.generate_content(prompt, **kwargs)
                return response.text
            except Exception as e:
                logger.warning(f"Attempt {attempt}/{self.max_retries} failed: {e}")
                if attempt < self.max_retries:
                    time.sleep(self.retry_delay * attempt)
                else:
                    raise RuntimeError(f"Gemini generation failed after {self.max_retries} retries: {e}")

    # ─────────────────────────────────────────
    # Streaming Generation
    # ─────────────────────────────────────────
    def stream(self, prompt: str) -> Generator[str, None, None]:
        """
        Stream generated text chunks for a prompt.
        Yields: text chunk strings
        """
        response = self._model.generate_content(prompt, stream=True)
        for chunk in response:
            if chunk.text:
                yield chunk.text

    # ─────────────────────────────────────────
    # Multi-turn Chat
    # ─────────────────────────────────────────
    def start_chat(
        self,
        session_id: str,
        system_instruction: Optional[str] = None,
    ) -> None:
        """Start or reset a named chat session."""
        history = []
        if system_instruction:
            history.append({"role": "user", "parts": [system_instruction]})
            history.append({"role": "model", "parts": ["Understood. I will follow these instructions."]})

        self._chat_sessions[session_id] = self._model.start_chat(history=history)
        logger.info(f"Chat session started: {session_id}")

    def chat(self, session_id: str, message: str) -> str:
        """Send a message in an existing chat session and get a reply."""
        if session_id not in self._chat_sessions:
            self.start_chat(session_id)

        session = self._chat_sessions[session_id]
        response = session.send_message(message)
        return response.text

    def get_chat_history(self, session_id: str) -> List[Dict[str, str]]:
        """Return the full chat history for a session."""
        if session_id not in self._chat_sessions:
            return []
        return [
            {"role": msg.role, "content": msg.parts[0].text}
            for msg in self._chat_sessions[session_id].history
        ]

    # ─────────────────────────────────────────
    # Token Count Helper
    # ─────────────────────────────────────────
    def count_tokens(self, text: str) -> int:
        """Return estimated token count for a text string."""
        result = self._model.count_tokens(text)
        return result.total_tokens

# ponytail: gemini integration service
"""Reusable Gemini service using the modern google-genai SDK.
Implements generate_text(prompt) with env-loaded API key and model selection.
Falls back to a deterministic placeholder if the model cannot be reached.
"""
import concurrent.futures
import logging
import os
from typing import Optional
from dotenv import load_dotenv

# Load .env once at import time
load_dotenv(dotenv_path=os.path.join(os.path.dirname(__file__), "..", ".env"))

logger = logging.getLogger(__name__)
logger.setLevel(logging.INFO)
if not logger.handlers:
    handler = logging.StreamHandler()
    handler.setFormatter(logging.Formatter("%(asctime)s %(levelname)s %(message)s"))
    logger.addHandler(handler)

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")

_client = None
if GEMINI_API_KEY:
    try:
        from google import genai
        _client = genai.Client(api_key=GEMINI_API_KEY)
    except Exception as exc:
        logger.error(f"Failed to initialize Google GenAI client: {exc}")
else:
    logger.warning("GEMINI_API_KEY not set; Gemini calls will use fallback.")

PRIMARY_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.5-flash")
FALLBACK_MODELS = ["gemini-3.5-flash-lite", "gemini-3.8-flash"]

def generate_text(prompt: str, timeout: int = 15) -> str:
    """Generate a response from Gemini using the modern google-genai SDK.

    Args:
        prompt: The user prompt.
        timeout: Maximum seconds to wait for the API call.

    Returns:
        The generated text, or a deterministic fallback string.
    """
    if not _client:
        return "Gemini service unavailable (no API key configured)."

    def _call_model(model_name: str) -> Optional[str]:
        response = _client.models.generate_content(
            model=model_name,
            contents=prompt,
        )
        if response and response.text:
            return response.text.strip()
        return None

    candidate_models = [PRIMARY_MODEL] + [m for m in FALLBACK_MODELS if m != PRIMARY_MODEL]

    for model_name in candidate_models:
        try:
            with concurrent.futures.ThreadPoolExecutor(max_workers=1) as executor:
                future = executor.submit(_call_model, model_name)
                result = future.result(timeout=timeout)
                if result:
                    return result
        except concurrent.futures.TimeoutError:
            logger.error(f"Gemini call to {model_name} timed out.")
        except Exception as exc:
            logger.warning(f"Gemini call to {model_name} failed: {exc}")
            continue

    return "Gemini service unavailable (all model attempts failed)."

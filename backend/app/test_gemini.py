
import os
from pathlib import Path

from dotenv import load_dotenv
from google import genai
from google.genai import types

# Load environment variables
BASE_DIR = Path(__file__).resolve().parents[1]
load_dotenv(BASE_DIR / ".env")

API_KEY = os.getenv("GEMINI_API_KEY", "").strip()

MODEL = os.getenv(
    "GEMINI_MODEL",
    "gemini-3.8-flash"
).strip()

if not API_KEY:
    raise ValueError("GEMINI_API_KEY is missing!")

# Configure retries
retry_options = types.HttpRetryOptions(
    attempts=5,
    initial_delay=2.0,
    max_delay=30.0,
    http_status_codes=[408, 429, 500, 502, 503, 504]
)

# Initialize Gemini client
client = genai.Client(
    api_key=API_KEY,
    http_options=types.HttpOptions(
        timeout=600000,
        retry_options=retry_options
    )
)

print("=" * 45)
print("AIVORYNTH - GEMINI CONNECTION TEST")
print("=" * 45)
print("Model:", MODEL)
print("Timeout: 10 minutes")
print("Retries: 5")
print("\nConnecting to Gemini...")

try:
    response = client.models.generate_content(
        model=MODEL,
        contents="Introduce yourself as the AI engine of Aivorynth in two sentences."
    )

    if response.text:
        print("\nSUCCESS! GEMINI CONNECTED.")
        print("\nResponse:")
        print(response.text)
    else:
        print("\nEmpty response received.")

except Exception as error:
    print("\nCONNECTION FAILED")
    print("Error:", type(error).__name__)
    print("Details:", str(error))

print("\nTest completed.")

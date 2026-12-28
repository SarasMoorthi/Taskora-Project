
import os
from pathlib import Path
from dotenv import load_dotenv
from supabase import create_client

# Load environment variables from the root .env file
BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")

# Read Supabase credentials
SUPABASE_URL = os.getenv("VITE_SUPABASE_URL")
SUPABASE_KEY = os.getenv("VITE_SUPABASE_PUBLISHABLE_KEY")

# Validate credentials
if not SUPABASE_URL:
    raise ValueError("Supabase URL is missing")

if not SUPABASE_KEY:
    raise ValueError("Supabase publishable key is missing")


def get_supabase_client(access_token: str | None = None):
    # Create a Supabase client
    client = create_client(
        SUPABASE_URL,
        SUPABASE_KEY
    )

    # Attach the logged-in user's access token
    if access_token:
        client.postgrest.auth(access_token)

    return client


print("Taskora Python database configuration loaded!")

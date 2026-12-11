
import os
import requests
from dotenv import load_dotenv

load_dotenv()

TOKEN = os.getenv("TELEGRAM_BOT_TOKEN")

if not TOKEN:
    raise ValueError("Telegram token missing from .env")

BASE_URL = f"https://api.telegram.org/bot{TOKEN}"

# Check which bot this token belongs to
me = requests.get(f"{BASE_URL}/getMe", timeout=15).json()

print("Bot information:")
print(me)

# Check webhook configuration
webhook = requests.get(
    f"{BASE_URL}/getWebhookInfo",
    timeout=15
).json()

print("\nWebhook information:")
print(webhook)

# Check pending messages
updates = requests.get(
    f"{BASE_URL}/getUpdates",
    timeout=15
).json()

print("\nUpdates:")
print(updates)

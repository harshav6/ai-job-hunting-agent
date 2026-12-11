
import os
import requests
from dotenv import load_dotenv

load_dotenv()

TOKEN = os.getenv("TELEGRAM_BOT_TOKEN")
CHAT_ID = os.getenv("TELEGRAM_CHAT_ID")


def send_message(message: str):
    if not TOKEN or not CHAT_ID:
        raise ValueError("Telegram credentials missing from .env")

    url = f"https://api.telegram.org/bot{TOKEN}/sendMessage"

    payload = {
        "chat_id": CHAT_ID,
        "text": message,
    }

    response = requests.post(url, json=payload, timeout=15)
    response.raise_for_status()

    result = response.json()

    if not result.get("ok"):
        raise RuntimeError(f"Telegram error: {result}")

    return result


if __name__ == "__main__":
    send_message(
        "Hello! Your AI Job Hunting Agent is connected successfully."
    )
    print("Telegram notification sent!")

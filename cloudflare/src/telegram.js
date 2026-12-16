
export async function sendTelegramMessage(env, message) {
  const token = env.TELEGRAM_BOT_TOKEN;

  // Support multiple chat IDs while retaining the old configuration.
  const chatIds = [
    ...(env.TELEGRAM_CHAT_IDS || "")
      .split(",")
      .map(id => id.trim())
      .filter(Boolean),
    env.TELEGRAM_CHAT_ID
  ].filter(Boolean);

  const uniqueChatIds = [...new Set(chatIds)];

  if (!token || uniqueChatIds.length === 0) {
    throw new Error("Telegram credentials are missing.");
  }

  const results = await Promise.allSettled(
    uniqueChatIds.map(async chatId => {
      const response = await fetch(
        `https://api.telegram.org/bot${token}/sendMessage`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            chat_id: chatId,
            text: message
          })
        }
      );

      const result = await response.json();

      if (!response.ok || !result.ok) {
        throw new Error(`Telegram delivery failed for chat ${chatId}`);
      }

      return chatId;
    })
  );

  const sent = results.filter(r => r.status === "fulfilled");
  const failed = results.filter(r => r.status === "rejected");

  console.log(
    `Telegram delivery: ${sent.length} sent, ${failed.length} failed`
  );

  if (failed.length > 0) {
    throw new Error("Some Telegram notifications failed.");
  }

  return { sent: sent.length, failed: failed.length };
}

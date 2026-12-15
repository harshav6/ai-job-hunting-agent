
import { sendTelegramMessage } from "./telegram.js";

const MAX_ATTEMPTS = 3;

function parseJSON(value, fallback = {}) {
  if (!value) return fallback;

  try {
    return typeof value === "string"
      ? JSON.parse(value)
      : value;
  } catch {
    return fallback;
  }
}

function formatJobMessage(job) {
  const languages = parseJSON(job.languages);

  let location = job.city || "Location not specified";

  if ((job.working_mode || "").toLowerCase() === "remote") {
    location += " (Remote)";
  }

  const jobUrl = job.job_url || job.apply_url || "";

  return (
    "🔔 NEW MATCHING JOB\n\n" +
    `💼 ${job.title || "Untitled position"}\n` +
    `🏢 ${job.company_name || "Unknown company"}\n` +
    `📍 ${location}\n` +
    `🏠 Work mode: ${job.working_mode || "Unknown"}\n` +
    `🇩🇪 German: ${languages.german || "unknown"}\n` +
    `🇬🇧 English: ${languages.english || "unknown"}\n\n` +
    `🔗 ${jobUrl}`
  );
}

export async function dispatchPendingNotifications(db, env) {
  const pending = await db.prepare(`
    SELECT job_id, attempts
    FROM notifications
    WHERE status = 'pending'
      AND attempts < ?
    ORDER BY created_at ASC
    LIMIT 20
  `).bind(MAX_ATTEMPTS).all();

  let sent = 0;
  let failed = 0;
  let skipped = 0;

  for (const notification of pending.results || []) {
    const job = await db.prepare(`
      SELECT *
      FROM jobs
      WHERE id = ?
    `).bind(notification.job_id).first();

    if (!job) {
      await db.prepare(`
        UPDATE notifications
        SET status = 'failed',
            last_error = 'Job not found'
        WHERE job_id = ?
      `).bind(notification.job_id).run();

      failed++;
      continue;
    }

    try {
      const message = formatJobMessage(job);

      await sendTelegramMessage(env, message);

      await db.prepare(`
        UPDATE notifications
        SET status = 'sent',
            sent_at = ?,
            last_error = NULL
        WHERE job_id = ?
      `).bind(
        new Date().toISOString(),
        notification.job_id
      ).run();

      sent++;

    } catch (error) {
      const attempts = notification.attempts + 1;

      const status = attempts >= MAX_ATTEMPTS
        ? "failed"
        : "pending";

      await db.prepare(`
        UPDATE notifications
        SET attempts = ?,
            status = ?,
            last_error = ?
        WHERE job_id = ?
      `).bind(
        attempts,
        status,
        error.name || "Telegram delivery error",
        notification.job_id
      ).run();

      failed++;
    }
  }

  return { sent, failed, skipped };
}

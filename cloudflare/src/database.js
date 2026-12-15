
const JOB_COLUMNS = [
  "id", "title",
  "company_name", "company_slug", "company_website", "company_logo",
  "city", "city_slug", "state", "state_code", "country_code",
  "postal_code", "latitude", "longitude",
  "types", "field", "sub_field", "working_mode",
  "salary", "skills", "languages", "details",
  "posted_at", "first_seen_at", "expires_at", "discovered_at",
  "job_url", "apply_url", "raw_json"
];

const BATCH_SIZE = 50;

function jsonString(value) {
  return value == null ? null : JSON.stringify(value);
}

function getJobValues(job) {
  const company = job.company || {};
  const location = job.location || {};

  return [
    job.id,
    job.title || "Untitled position",
    company.name || null,
    company.slug || null,
    company.website_domain || null,
    company.logo_url || null,
    location.city || null,
    location.city_slug || null,
    location.state || null,
    location.state_code || null,
    location.country_code || null,
    location.postal_code || null,
    location.latitude == null ? null : String(location.latitude),
    location.longitude == null ? null : String(location.longitude),
    jsonString(job.types),
    job.field || null,
    job.sub_field || null,
    job.working_mode || null,
    jsonString(job.salary),
    jsonString(job.skills),
    jsonString(job.languages),
    jsonString(job.details),
    job.posted_at || null,
    job.first_seen_at || null,
    job.expires_at || null,
    new Date().toISOString(),
    job.url || null,
    job.apply_url || null,
    JSON.stringify(job)
  ];
}

function chunks(items, size) {
  const result = [];

  for (let i = 0; i < items.length; i += size) {
    result.push(items.slice(i, i + size));
  }

  return result;
}

export async function saveJobs(db, jobs) {
  let inserted = 0;
  let skipped = 0;
  const insertedIds = [];

  const validJobs = jobs.filter(job => job && job.id);
  skipped += jobs.length - validJobs.length;

  const placeholders = JOB_COLUMNS.map(() => "?").join(", ");

  const sql = `
    INSERT OR IGNORE INTO jobs (${JOB_COLUMNS.join(", ")})
    VALUES (${placeholders})
  `;

  for (const batch of chunks(validJobs, BATCH_SIZE)) {
    const statements = batch.map(job =>
      db.prepare(sql).bind(...getJobValues(job))
    );

    const results = await db.batch(statements);

    results.forEach((result, index) => {
      if (result.meta.changes > 0) {
        inserted++;
        insertedIds.push(batch[index].id);
      } else {
        skipped++;
      }
    });
  }

  return {
    inserted,
    skipped,
    total_received: jobs.length,
    inserted_ids: insertedIds
  };
}

export async function getSyncValue(db, key) {
  const result = await db
    .prepare("SELECT value FROM sync_state WHERE key = ?")
    .bind(key)
    .first();

  return result?.value ?? null;
}

export async function setSyncValue(db, key, value) {
  await db.prepare(`
    INSERT INTO sync_state (key, value, updated_at)
    VALUES (?, ?, ?)
    ON CONFLICT(key) DO UPDATE SET
      value = excluded.value,
      updated_at = excluded.updated_at
  `).bind(
    key,
    value,
    new Date().toISOString()
  ).run();
}

export async function queueNotifications(db, jobIds) {
  let queued = 0;
  let skipped = 0;

  const uniqueIds = [...new Set(jobIds)];

  for (const batch of chunks(uniqueIds, BATCH_SIZE)) {
    const statements = batch.map(jobId =>
      db.prepare(`
        INSERT OR IGNORE INTO notifications
        (job_id, status, attempts, created_at)
        VALUES (?, 'pending', 0, ?)
      `).bind(jobId, new Date().toISOString())
    );

    const results = await db.batch(statements);

    for (const result of results) {
      if (result.meta.changes > 0) {
        queued++;
      } else {
        skipped++;
      }
    }
  }

  return { queued, skipped };
}


const VALID_STATUSES = [
  "applied",
  "screening",
  "interview",
  "offer",
  "rejected",
  "withdrawn"
];

async function getAuthenticatedUser(request, auth) {
  const session = await auth.api.getSession({
    headers: request.headers
  });

  return session?.user ?? null;
}

function json(data, status = 200) {
  return Response.json(data, { status });
}

function getJobId(pathname, action) {
  const match = pathname.match(
    new RegExp(`^/api/jobs/([^/]+)/${action}$`)
  );

  return match ? decodeURIComponent(match[1]) : null;
}

async function jobExists(env, jobId) {
  const result = await env.JOBS_DB
    .prepare("SELECT id FROM jobs WHERE id = ?")
    .bind(jobId)
    .first();

  return Boolean(result);
}

function parseJob(row) {
  if (!row) return null;

  const jsonFields = [
    "types",
    "salary",
    "skills",
    "languages",
    "details"
  ];

  const job = { ...row };

  for (const field of jsonFields) {
    if (typeof job[field] === "string") {
      try {
        job[field] = JSON.parse(job[field]);
      } catch {
        // Preserve the original value if it is not valid JSON.
      }
    }
  }

  return job;
}

// Save a job for the authenticated user.
async function saveJob(request, env, userId, jobId) {
  if (!await jobExists(env, jobId)) {
    return json({ error: "Job not found" }, 404);
  }

  await env.DB.prepare(`
    INSERT OR IGNORE INTO saved_jobs (user_id, job_id)
    VALUES (?, ?)
  `).bind(userId, jobId).run();

  return json({
    message: "Job saved successfully",
    job_id: jobId
  });
}

// Remove a saved job.
async function unsaveJob(env, userId, jobId) {
  await env.DB.prepare(`
    DELETE FROM saved_jobs
    WHERE user_id = ? AND job_id = ?
  `).bind(userId, jobId).run();

  return json({
    message: "Job removed from saved jobs",
    job_id: jobId
  });
}

// Retrieve saved jobs.
async function getSavedJobs(request, env, userId) {
  const url = new URL(request.url);
  const limit = Math.min(
    Math.max(Number(url.searchParams.get("limit")) || 20, 1),
    100
  );
  const offset = Math.max(
    Number(url.searchParams.get("offset")) || 0,
    0
  );

  const count = await env.DB.prepare(`
    SELECT COUNT(*) AS total
    FROM saved_jobs
    WHERE user_id = ?
  `).bind(userId).first();

  const saved = await env.DB.prepare(`
    SELECT job_id, saved_at
    FROM saved_jobs
    WHERE user_id = ?
    ORDER BY saved_at DESC
    LIMIT ? OFFSET ?
  `).bind(userId, limit, offset).all();

  const records = saved.results ?? [];
  const jobIds = records.map(item => item.job_id);

  let jobs = [];

  if (jobIds.length > 0) {
    const placeholders = jobIds.map(() => "?").join(",");

    const result = await env.JOBS_DB.prepare(`
      SELECT *
      FROM jobs
      WHERE id IN (${placeholders})
    `).bind(...jobIds).all();

    const jobMap = new Map(
      (result.results ?? []).map(job => [job.id, job])
    );

    jobs = records
      .map(item => {
        const job = jobMap.get(item.job_id);

        return job
          ? {
              ...parseJob(job),
              saved_at: item.saved_at
            }
          : null;
      })
      .filter(Boolean);
  }

  return json({
    jobs,
    pagination: {
      total: count?.total ?? 0,
      limit,
      offset,
      has_more: offset + limit < (count?.total ?? 0)
    }
  });
}

// Record a job application.
async function applyToJob(env, userId, jobId) {
  if (!await jobExists(env, jobId)) {
    return json({ error: "Job not found" }, 404);
  }

  const existing = await env.DB.prepare(`
    SELECT id, status, applied_at
    FROM applications
    WHERE user_id = ? AND job_id = ?
  `).bind(userId, jobId).first();

  if (existing) {
    return json({
      message: "Application already exists",
      application: existing
    });
  }

  const applicationId = crypto.randomUUID();

  await env.DB.prepare(`
    INSERT INTO applications (
      id,
      user_id,
      job_id,
      status
    )
    VALUES (?, ?, ?, 'applied')
  `).bind(applicationId, userId, jobId).run();

  return json({
    message: "Application recorded successfully",
    application: {
      id: applicationId,
      job_id: jobId,
      status: "applied"
    }
  }, 201);
}

// Retrieve the user's applications.
async function getApplications(request, env, userId) {
  const url = new URL(request.url);

  const limit = Math.min(
    Math.max(Number(url.searchParams.get("limit")) || 20, 1),
    100
  );

  const offset = Math.max(
    Number(url.searchParams.get("offset")) || 0,
    0
  );

  const count = await env.DB.prepare(`
    SELECT COUNT(*) AS total
    FROM applications
    WHERE user_id = ?
  `).bind(userId).first();

  const result = await env.DB.prepare(`
    SELECT *
    FROM applications
    WHERE user_id = ?
    ORDER BY updated_at DESC
    LIMIT ? OFFSET ?
  `).bind(userId, limit, offset).all();

  const applications = result.results ?? [];
  const jobIds = [...new Set(applications.map(item => item.job_id))];

  let jobMap = new Map();

  if (jobIds.length > 0) {
    const placeholders = jobIds.map(() => "?").join(",");

    const jobsResult = await env.JOBS_DB.prepare(`
      SELECT *
      FROM jobs
      WHERE id IN (${placeholders})
    `).bind(...jobIds).all();

    jobMap = new Map(
      (jobsResult.results ?? []).map(job => [
        job.id,
        parseJob(job)
      ])
    );
  }

  const jobs = applications.map(application => ({
    ...application,
    job: jobMap.get(application.job_id) ?? null
  }));

  return json({
    applications: jobs,
    pagination: {
      total: count?.total ?? 0,
      limit,
      offset,
      has_more: offset + limit < (count?.total ?? 0)
    }
  });
}

// Update application status or notes.
async function updateApplication(request, env, userId, applicationId) {
  let body;

  try {
    body = await request.json();
  } catch {
    return json({ error: "Invalid JSON body" }, 400);
  }

  const updates = [];
  const values = [];

  if (body.status !== undefined) {
    if (!VALID_STATUSES.includes(body.status)) {
      return json({
        error: "Invalid application status",
        allowed_statuses: VALID_STATUSES
      }, 400);
    }

    updates.push("status = ?");
    values.push(body.status);
  }

  if (body.notes !== undefined) {
    if (body.notes !== null && typeof body.notes !== "string") {
      return json({ error: "Notes must be a string or null" }, 400);
    }

    updates.push("notes = ?");
    values.push(body.notes);
  }

  if (body.applied_at !== undefined) {
    if (
      typeof body.applied_at !== "string" ||
      Number.isNaN(Date.parse(body.applied_at))
    ) {
      return json({ error: "Invalid application date" }, 400);
    }

    updates.push("applied_at = ?");
    values.push(body.applied_at);
  }

  if (updates.length === 0) {
    return json({ error: "No valid fields provided" }, 400);
  }

  updates.push("updated_at = CURRENT_TIMESTAMP");

  values.push(applicationId, userId);

  const result = await env.DB.prepare(`
    UPDATE applications
    SET ${updates.join(", ")}
    WHERE id = ? AND user_id = ?
  `).bind(...values).run();

  if (result.meta?.changes === 0) {
    return json({ error: "Application not found" }, 404);
  }

  const application = await env.DB.prepare(`
    SELECT *
    FROM applications
    WHERE id = ? AND user_id = ?
  `).bind(applicationId, userId).first();

  return json({
    message: "Application updated successfully",
    application
  });
}

export async function handleJobManagement(request, env, auth) {
  try {
    const user = await getAuthenticatedUser(request, auth);

    if (!user) {
      return json({ error: "Unauthorized" }, 401);
    }

    const userId = user.id;
    const url = new URL(request.url);
    const pathname = url.pathname;

    if (pathname === "/api/saved-jobs" && request.method === "GET") {
      return await getSavedJobs(request, env, userId);
    }

    if (pathname === "/api/applications" && request.method === "GET") {
      return await getApplications(request, env, userId);
    }

    const saveId = getJobId(pathname, "save");

    if (saveId && request.method === "POST") {
      return await saveJob(request, env, userId, saveId);
    }

    if (saveId && request.method === "DELETE") {
      return await unsaveJob(env, userId, saveId);
    }

    const applyId = getJobId(pathname, "apply");

    if (applyId && request.method === "POST") {
      return await applyToJob(env, userId, applyId);
    }

    const applicationMatch = pathname.match(
      /^\/api\/applications\/([^/]+)$/
    );

    if (applicationMatch && request.method === "PATCH") {
      return await updateApplication(
        request,
        env,
        userId,
        decodeURIComponent(applicationMatch[1])
      );
    }

    return json({ error: "Route not found" }, 404);

  } catch (error) {
    console.error("Job management API error:", error);

    return json({
      error: "Unable to process job management request"
    }, 500);
  }
}

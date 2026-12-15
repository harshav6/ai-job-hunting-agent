
function json(data, status = 200) {
  return Response.json(data, { status });
}

async function getAuthenticatedUser(request, auth) {
  const session = await auth.api.getSession({
    headers: request.headers
  });

  return session?.user ?? null;
}

function parseJson(value, fallback = null) {
  try {
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

export async function handleJobs(request, env, auth) {
  const user = await getAuthenticatedUser(request, auth);

  if (!user) {
    return json({ error: "Unauthorized" }, 401);
  }

  if (request.method !== "GET") {
    return json({ error: "Method not allowed" }, 405);
  }

  const url = new URL(request.url);
  const search = url.searchParams.get("search")?.trim() || "";
  const city = url.searchParams.get("city")?.trim() || "";
  const field = url.searchParams.get("field")?.trim() || "";
  const workMode = url.searchParams.get("work_mode")?.trim() || "";

  const requestedLimit = Number(url.searchParams.get("limit") || 20);
  const limit = Number.isFinite(requestedLimit)
    ? Math.min(Math.max(Math.floor(requestedLimit), 1), 100)
    : 20;

  const requestedOffset = Number(url.searchParams.get("offset") || 0);
  const offset = Number.isFinite(requestedOffset)
    ? Math.max(Math.floor(requestedOffset), 0)
    : 0;

  const conditions = [];
  const values = [];

  if (search) {
    conditions.push(
      "(title LIKE ? OR company_name LIKE ? OR details LIKE ?)"
    );
    const term = `%${search}%`;
    values.push(term, term, term);
  }

  if (city) {
    conditions.push("city LIKE ?");
    values.push(`%${city}%`);
  }

  if (field) {
    conditions.push("field LIKE ?");
    values.push(`%${field}%`);
  }

  if (workMode) {
    conditions.push("working_mode = ?");
    values.push(workMode);
  }

  // Exclude jobs whose expiry date has passed.
  conditions.push("(expires_at IS NULL OR expires_at = '' OR expires_at >= ?)");
  values.push(new Date().toISOString());

  const whereClause = `WHERE ${conditions.join(" AND ")}`;

  try {
    const countResult = await env.JOBS_DB.prepare(`
      SELECT COUNT(*) AS total
      FROM jobs
      ${whereClause}
    `).bind(...values).first();

    const result = await env.JOBS_DB.prepare(`
      SELECT
        id,
        title,
        company_name,
        company_website,
        company_logo,
        city,
        state,
        country_code,
        types,
        field,
        sub_field,
        working_mode,
        salary,
        skills,
        languages,
        details,
        posted_at,
        first_seen_at,
        expires_at,
        job_url,
        apply_url
      FROM jobs
      ${whereClause}
      ORDER BY first_seen_at DESC
      LIMIT ? OFFSET ?
    `).bind(...values, limit, offset).all();

    const jobs = result.results.map(job => ({
      ...job,
      types: parseJson(job.types, []),
      salary: parseJson(job.salary),
      skills: parseJson(job.skills, []),
      languages: parseJson(job.languages, []),
      details: parseJson(job.details)
    }));

    return json({
      jobs,
      pagination: {
        total: countResult?.total ?? 0,
        limit,
        offset,
        has_more: offset + jobs.length < (countResult?.total ?? 0)
      }
    });

  } catch (error) {
    console.error("Jobs API error:", error);
    return json({ error: "Unable to retrieve jobs" }, 500);
  }
}

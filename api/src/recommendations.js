
function parseJson(value, fallback = []) {
  try {
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

function normalise(value) {
  return String(value ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9+#.]+/g, " ")
    .trim();
}

function toArray(value) {
  if (Array.isArray(value)) return value;
  return parseJson(value, []);
}

function includesMatch(values, target) {
  const normalizedTarget = normalise(target);
  if (!normalizedTarget) return false;

  return values.some((value) => {
    const normalizedValue = normalise(value);
    return normalizedValue &&
      (normalizedValue.includes(normalizedTarget) ||
       normalizedTarget.includes(normalizedValue));
  });
}

function getLanguageNames(value) {
  const result = toArray(value);

  // Guarantee that we always work with an array.
  const items = Array.isArray(result)
    ? result
    : result == null
      ? []
      : [result];

  return items
    .map((item) => {
      if (typeof item === "string") {
        return normalise(item);
      }

      if (item && typeof item === "object") {
        return normalise(
          item.language ??
          item.name ??
          item.lang ??
          item.value ??
          ""
        );
      }

      return "";
    })
    .filter(Boolean);
}

function scoreJob(job, profile, preferences, skills, languages) {
  const jobSkills = toArray(job.skills);
  const jobTypes = toArray(job.types);
  const jobLanguages = getLanguageNames(job.languages);

  const matchedSkills = skills.filter((skill) =>
    includesMatch(jobSkills, skill)
  );

  const skillScore = skills.length
    ? (matchedSkills.length / skills.length) * 40
    : 0;

  const preferredFields = [
    ...toArray(preferences.preferred_fields),
    profile.field_of_study
  ].filter(Boolean);

  const fieldScore = preferredFields.length &&
    includesMatch(
      preferredFields,
      `${job.field || ""} ${job.sub_field || ""}`
    ) ? 20 : 0;

  const preferredLocations = toArray(preferences.preferred_locations);
  const jobLocation = `${job.city || ""} ${job.state || ""} ${job.country_code || ""}`;

  const locationScore = preferredLocations.length &&
    includesMatch(preferredLocations, jobLocation) ? 15 : 0;

  const preferredTypes = toArray(preferences.job_types);

  const typeScore = preferredTypes.length &&
    includesMatch(preferredTypes, jobTypes.join(" ")) ? 10 : 0;

  const preferredModes = toArray(preferences.work_modes);

  const modeScore = preferredModes.length &&
    includesMatch(preferredModes, job.working_mode) ? 10 : 0;

  // If a job has no language requirements, do not penalise it.
  let languageScore = 0;

  if (jobLanguages.length === 0) {
    languageScore = 5;
  } else if (languages.length > 0) {
    const matchedLanguages = languages.filter((language) =>
      includesMatch(jobLanguages, language)
    );

    languageScore =
      (matchedLanguages.length / languages.length) * 5;
  }

  const total = Math.round(
    skillScore +
    fieldScore +
    locationScore +
    typeScore +
    modeScore +
    languageScore
  );

  return {
    match_score: Math.min(total, 100),
    matched_skills: matchedSkills
  };
}

async function getAuthenticatedUser(request, auth) {
  const session = await auth.api.getSession({
    headers: request.headers
  });

  return session?.user ?? null;
}

function json(data, status = 200) {
  return Response.json(data, { status });
}

export async function handleRecommendations(request, env, auth) {
  const user = await getAuthenticatedUser(request, auth);

  if (!user) {
    return json({ error: "Unauthorized" }, 401);
  }

  if (request.method !== "GET") {
    return json({ error: "Method not allowed" }, 405);
  }

  try {
    const url = new URL(request.url);

    const requestedLimit = Number(url.searchParams.get("limit") || 20);
    const limit = Number.isFinite(requestedLimit)
      ? Math.min(Math.max(Math.floor(requestedLimit), 1), 100)
      : 20;

    const requestedOffset = Number(url.searchParams.get("offset") || 0);
    const offset = Number.isFinite(requestedOffset)
      ? Math.max(Math.floor(requestedOffset), 0)
      : 0;

    const requestedMinScore = Number(
      url.searchParams.get("min_score") || 30
    );

    const minScore = Number.isFinite(requestedMinScore)
      ? Math.min(Math.max(requestedMinScore, 0), 100)
      : 30;

    // Load this user's profile and preferences.
    const [profile, preferences, skillResult, languageResult] =
      await Promise.all([
        env.DB.prepare(
          "SELECT * FROM user_profiles WHERE user_id = ?"
        ).bind(user.id).first(),

        env.DB.prepare(
          "SELECT * FROM user_preferences WHERE user_id = ?"
        ).bind(user.id).first(),

        env.DB.prepare(
          "SELECT skill_name FROM user_skills WHERE user_id = ?"
        ).bind(user.id).all(),

        env.DB.prepare(
          "SELECT language FROM user_languages WHERE user_id = ?"
        ).bind(user.id).all()
      ]);

    if (!profile || !preferences) {
      return json({
        error: "Complete your profile before getting recommendations."
      }, 400);
    }

    const skills = (skillResult.results || [])
      .map((item) => item.skill_name)
      .filter(Boolean);

    const languages = (languageResult.results || [])
      .map((item) => item.language)
      .filter(Boolean);

    // Score the latest active jobs from the shared database.
    const jobsResult = await env.JOBS_DB.prepare(`
      SELECT id, title, company_name, company_website, company_logo,
        city, state, country_code, types, field, sub_field,
        working_mode, salary, skills, languages, details,
        posted_at, first_seen_at, expires_at, job_url, apply_url
      FROM jobs
      WHERE expires_at IS NULL
         OR expires_at = ''
         OR expires_at >= ?
      ORDER BY first_seen_at DESC
      LIMIT 5000
    `).bind(new Date().toISOString()).all();

    const recommendations = (jobsResult.results || [])
      .map((job) => {
        const result = scoreJob(
          job,
          profile,
          preferences,
          skills,
          languages
        );

        return {
          ...job,
          types: toArray(job.types),
          skills: toArray(job.skills),
          languages: toArray(job.languages),
          salary: parseJson(job.salary, null),
          details: parseJson(job.details, null),
          match_score: result.match_score,
          matched_skills: result.matched_skills
        };
      })
      .filter((job) => job.match_score >= minScore)
      .sort((a, b) => b.match_score - a.match_score);

    const total = recommendations.length;

    return json({
      jobs: recommendations.slice(offset, offset + limit),
      pagination: {
        total,
        limit,
        offset,
        has_more: offset + limit < total
      },
      matching: {
        minimum_score: minScore,
        candidates_evaluated: jobsResult.results?.length || 0
      }
    });
  } catch (error) {
    console.error("Recommendations API error:", error);
    return json({ error: "Unable to generate recommendations" }, 500);
  }
}

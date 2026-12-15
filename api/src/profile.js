
function json(data, status = 200) {
  return Response.json(data, { status });
}

async function getAuthenticatedUser(request, auth) {
  const session = await auth.api.getSession({
    headers: request.headers
  });

  return session?.user ?? null;
}

async function readBody(request) {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

export async function handleProfile(request, env, auth) {
  const user = await getAuthenticatedUser(request, auth);

  if (!user) {
    return json({ error: "Unauthorized" }, 401);
  }

  const userId = user.id;
  const url = new URL(request.url);
  const path = url.pathname;
  const method = request.method;

  try {
    // GET /api/profile
    if (path === "/api/profile" && method === "GET") {
      const profile = await env.DB.prepare(
        "SELECT * FROM user_profiles WHERE user_id = ?"
      ).bind(userId).first();

      const skills = await env.DB.prepare(
        "SELECT id, skill_name, proficiency FROM user_skills WHERE user_id = ? ORDER BY skill_name"
      ).bind(userId).all();

      const languages = await env.DB.prepare(
        "SELECT id, language, proficiency FROM user_languages WHERE user_id = ? ORDER BY language"
      ).bind(userId).all();

      const preferences = await env.DB.prepare(
        "SELECT * FROM user_preferences WHERE user_id = ?"
      ).bind(userId).first();

      return json({
        user: {
          id: user.id,
          name: user.name,
          email: user.email
        },
        profile,
        skills: skills.results,
        languages: languages.results,
        preferences
      });
    }

    // PUT /api/profile
    if (path === "/api/profile" && method === "PUT") {
      const body = await readBody(request);

      if (!body) {
        return json({ error: "Invalid JSON body" }, 400);
      }

      const allowedFields = [
        "university",
        "degree",
        "field_of_study",
        "study_level",
        "graduation_year",
        "experience_years",
        "bio"
      ];

      const values = allowedFields.map((field) => body[field] ?? null);

      if (
        body.graduation_year != null &&
        (!Number.isInteger(body.graduation_year) ||
          body.graduation_year < 1950 ||
          body.graduation_year > 2100)
      ) {
        return json({ error: "Invalid graduation year" }, 400);
      }

      if (
        body.experience_years != null &&
        (!Number.isFinite(body.experience_years) ||
          body.experience_years < 0 ||
          body.experience_years > 60)
      ) {
        return json({ error: "Invalid experience years" }, 400);
      }

      await env.DB.prepare(`
        INSERT INTO user_profiles (
          user_id, university, degree, field_of_study,
          study_level, graduation_year, experience_years, bio,
          updated_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
        ON CONFLICT(user_id) DO UPDATE SET
          university = excluded.university,
          degree = excluded.degree,
          field_of_study = excluded.field_of_study,
          study_level = excluded.study_level,
          graduation_year = excluded.graduation_year,
          experience_years = excluded.experience_years,
          bio = excluded.bio,
          updated_at = CURRENT_TIMESTAMP
      `).bind(userId, ...values).run();

      return json({ message: "Profile saved successfully" });
    }

    // POST /api/profile/skills
    if (path === "/api/profile/skills" && method === "POST") {
      const body = await readBody(request);

      if (
        !body ||
        typeof body.skill_name !== "string" ||
        !body.skill_name.trim()
      ) {
        return json({ error: "skill_name is required" }, 400);
      }

      const id = crypto.randomUUID();

      await env.DB.prepare(`
        INSERT INTO user_skills (id, user_id, skill_name, proficiency)
        VALUES (?, ?, ?, ?)
        ON CONFLICT(user_id, skill_name)
        DO UPDATE SET proficiency = excluded.proficiency
      `).bind(
        id,
        userId,
        body.skill_name.trim(),
        body.proficiency ?? null
      ).run();

      return json({ message: "Skill saved successfully" });
    }

    // POST /api/profile/languages
    if (path === "/api/profile/languages" && method === "POST") {
      const body = await readBody(request);

      if (
        !body ||
        typeof body.language !== "string" ||
        !body.language.trim() ||
        typeof body.proficiency !== "string" ||
        !body.proficiency.trim()
      ) {
        return json({
          error: "language and proficiency are required"
        }, 400);
      }

      const id = crypto.randomUUID();

      await env.DB.prepare(`
        INSERT INTO user_languages (id, user_id, language, proficiency)
        VALUES (?, ?, ?, ?)
        ON CONFLICT(user_id, language)
        DO UPDATE SET proficiency = excluded.proficiency
      `).bind(
        id,
        userId,
        body.language.trim(),
        body.proficiency.trim()
      ).run();

      return json({ message: "Language saved successfully" });
    }

    // GET /api/profile/preferences
    if (
      path === "/api/profile/preferences" &&
      method === "GET"
    ) {
      const preferences = await env.DB.prepare(
        "SELECT * FROM user_preferences WHERE user_id = ?"
      ).bind(userId).first();

      return json({ preferences });
    }

    // PUT /api/profile/preferences
    if (
      path === "/api/profile/preferences" &&
      method === "PUT"
    ) {
      const body = await readBody(request);

      if (!body) {
        return json({ error: "Invalid JSON body" }, 400);
      }

      const arrayFields = [
        "job_types",
        "preferred_locations",
        "work_modes",
        "preferred_fields"
      ];

      for (const field of arrayFields) {
        if (
          body[field] !== undefined &&
          (!Array.isArray(body[field]) ||
            !body[field].every((item) => typeof item === "string"))
        ) {
          return json({ error: `${field} must be an array of strings` }, 400);
        }
      }

      const allowedLevels = [
        "A1", "A2", "B1", "B2", "C1", "C2", "native"
      ];

      for (const field of ["german_level", "english_level"]) {
        if (
          body[field] != null &&
          !allowedLevels.includes(body[field])
        ) {
          return json({ error: `Invalid ${field}` }, 400);
        }
      }

      await env.DB.prepare(`
        INSERT INTO user_preferences (
          user_id, job_types, preferred_locations,
          work_modes, preferred_fields,
          german_level, english_level, updated_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
        ON CONFLICT(user_id) DO UPDATE SET
          job_types = excluded.job_types,
          preferred_locations = excluded.preferred_locations,
          work_modes = excluded.work_modes,
          preferred_fields = excluded.preferred_fields,
          german_level = excluded.german_level,
          english_level = excluded.english_level,
          updated_at = CURRENT_TIMESTAMP
      `).bind(
        userId,
        JSON.stringify(body.job_types ?? []),
        JSON.stringify(body.preferred_locations ?? []),
        JSON.stringify(body.work_modes ?? []),
        JSON.stringify(body.preferred_fields ?? []),
        body.german_level ?? null,
        body.english_level ?? null
      ).run();

      return json({ message: "Preferences saved successfully" });
    }

    return json({ error: "Profile endpoint not found" }, 404);

  } catch (error) {
    console.error("Profile API error:", error);
    return json({ error: "Internal server error" }, 500);
  }
}

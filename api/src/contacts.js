
async function getAuthenticatedUser(request, auth) {
  const session = await auth.api.getSession({
    headers: request.headers
  });

  return session?.user ?? null;
}

function json(data, status = 200) {
  return Response.json(data, { status });
}

async function searchMonid(env, body) {
  const response = await fetch("https://api.monid.ai/v1/run", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.MONID_API_KEY}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      provider: "sft",
      endpoint: "/free/linkedin/search",
      input: { body }
    })
  });

  const result = await response.json();

  // A provider 404 means no matching people were found.
  if (result.providerResponse?.httpStatus === 404) {
    return { contacts: [], notFound: true };
  }

  if (!response.ok || result.status === "FAILED") {
    console.error("Monid request failed:", result);
    throw new Error("Monid search failed");
  }

  if (result.providerResponse?.httpStatus === 429) {
    throw new Error("Monid rate limit reached");
  }

  if (
    result.providerResponse?.httpStatus &&
    result.providerResponse.httpStatus >= 400
  ) {
    console.error("Monid provider error:", result.providerResponse);
    throw new Error("People search provider returned an error");
  }

  const output = result.output;

  const people = Array.isArray(output)
    ? output
    : Array.isArray(output?.people)
      ? output.people
      : Array.isArray(output?.results)
        ? output.results
        : [];

  return { contacts: people, notFound: false };
}

function normaliseContacts(people, companyName) {
  return people.slice(0, 10).map(person => ({
    name: person.name ?? person.fullName ?? "Unknown",
    headline: person.headline ?? "",
    title: person.title ?? "",
    company: person.company ?? companyName,
    location: person.location ?? "",
    linkedinUrl:
      person.linkedinUrl ??
      person.linkedin_url ??
      null
  }));
}

export async function handleContacts(request, env, auth, jobId) {
  const user = await getAuthenticatedUser(request, auth);

  if (!user) {
    return json({ error: "Unauthorized" }, 401);
  }

  if (request.method !== "POST") {
    return json({ error: "Method not allowed" }, 405);
  }

  if (!env.MONID_API_KEY) {
    return json({ error: "Contact discovery is not configured" }, 503);
  }

  try {
    const job = await env.JOBS_DB.prepare(`
      SELECT id, title, company_name, city
      FROM jobs
      WHERE id = ?
      LIMIT 1
    `).bind(jobId).first();

    if (!job) {
      return json({ error: "Job not found" }, 404);
    }

    if (!job.company_name) {
      return json({
        error: "Company information is unavailable"
      }, 400);
    }

    // First search: recruiters at the company.
    let result = await searchMonid(env, {
      title: "Recruiter",
      company: job.company_name,
      limit: 10
    });

    // Broaden the search if no matching recruiters were found.
    if (result.notFound) {
      result = await searchMonid(env, {
        company: job.company_name,
        limit: 10
      });
    }

    return json({
      company: job.company_name,
      contacts: normaliseContacts(
        result.contacts,
        job.company_name
      ),
      message: result.contacts.length
        ? undefined
        : "No public professional profiles found for this company."
    });

  } catch (error) {
    console.error("Contact discovery error:", error);

    return json({
      error: error.message === "Monid rate limit reached"
        ? "Monid search limit reached. Try again later."
        : "Unable to discover hiring contacts. Please try again."
    }, error.message === "Monid rate limit reached" ? 429 : 502);
  }
}

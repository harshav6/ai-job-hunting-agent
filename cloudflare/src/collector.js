
const API_URL = "https://www.workingstudentjobs.de/api/v1/jobs";

const PAGE_LIMIT = 300;
const MAX_RETRIES = 3;

async function fetchPage(url, retry = 0) {
  const response = await fetch(url, {
    headers: {
      "User-Agent": "AIJobHuntingAgent/1.0"
    }
  });

  if (response.status === 429) {
    if (retry >= MAX_RETRIES - 1) {
      throw new Error("API rate limit exceeded after retries.");
    }

    const retryAfter = Number(
      response.headers.get("Retry-After") || 60
    );

    const error = new Error("API rate limited. Retry required.");
    error.retryAfter = retryAfter;
    throw error;
  }

  if (!response.ok) {
    throw new Error(`WorkingStudentJobs API error: ${response.status}`);
  }

  return response.json();
}

export async function fetchJobsPage({ url = null, since = null } = {}) {
  let requestUrl;

  if (url) {
    // Continue using the API's pagination URL.
    requestUrl = new URL(url);
  } else {
    requestUrl = new URL(API_URL);

    requestUrl.searchParams.set("limit", String(PAGE_LIMIT));
    requestUrl.searchParams.set("ref", "ai_job_hunting_agent");

    if (since) {
      requestUrl.searchParams.set("since", since);
    }
  }

  const payload = await fetchPage(requestUrl.toString());

  if (!Array.isArray(payload.data)) {
    throw new Error("Unexpected API response: data is not an array.");
  }

  return {
    jobs: payload.data,
    nextUrl: payload.links?.next || null,
    fetched: payload.data.length
  };
}

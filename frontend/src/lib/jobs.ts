
const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8787";

export interface Job {
  id: string;
  title: string;
  company_name: string | null;
  company_website?: string | null;
  company_logo?: string | null;
  city: string | null;
  state?: string | null;
  country_code?: string | null;
  types: string[];
  field: string | null;
  sub_field?: string | null;
  working_mode: string | null;
  salary?: unknown;
  skills: string[];
  languages: unknown[];
  details?: unknown;
  posted_at?: string | null;
  first_seen_at?: string | null;
  expires_at?: string | null;
  job_url?: string | null;
  apply_url?: string | null;
  match_score?: number;
  matched_skills?: string[];
  saved_at?: string;
}

export interface JobFilters {
  search?: string;
  city?: string;
  field?: string;
  work_mode?: string;
  limit?: number;
  offset?: number;
}

export interface JobsResponse {
  jobs: Job[];
  pagination: {
    total: number;
    limit: number;
    offset: number;
    has_more: boolean;
  };
}

export interface Application {
  id: string;
  user_id: string;
  job_id: string;
  status:
    | "applied"
    | "screening"
    | "interview"
    | "offer"
    | "rejected"
    | "withdrawn";
  applied_at: string;
  notes: string | null;
  created_at: string;
  updated_at: string;
  job?: Job | null;
}

export interface ApplicationsResponse {
  applications: Application[];
  pagination: {
    total: number;
    limit: number;
    offset: number;
    has_more: boolean;
  };
}

export interface ApplicationUpdate {
  status?: Application["status"];
  notes?: string | null;
  applied_at?: string;
}

// Shared API request helper.
async function apiRequest<T>(
  endpoint: string,
  method = "GET",
  body?: unknown
): Promise<T> {
  const response = await fetch(`${API_URL}${endpoint}`, {
    method,
    credentials: "include",
    headers: body !== undefined
      ? { "Content-Type": "application/json" }
      : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.error || data.message || "API request failed"
    );
  }

  return data as T;
}

// Build query parameters.
function buildParams(filters: JobFilters = {}) {
  const params = new URLSearchParams();

  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== "") {
      params.set(key, String(value));
    }
  });

  return params.toString();
}

// Discover jobs.
export async function getJobs(
  filters: JobFilters = {}
): Promise<JobsResponse> {
  const query = buildParams(filters);

  return apiRequest<JobsResponse>(
    `/api/jobs${query ? `?${query}` : ""}`
  );
}

// Get personalised recommendations.
export async function getRecommendations(
  filters: JobFilters = {}
): Promise<JobsResponse> {
  const query = buildParams(filters);

  return apiRequest<JobsResponse>(
    `/api/recommendations${query ? `?${query}` : ""}`
  );
}

// Save a job.
export async function saveJob(jobId: string) {
  return apiRequest<{ message: string; job_id: string }>(
    `/api/jobs/${encodeURIComponent(jobId)}/save`,
    "POST"
  );
}

// Unsave a job.
export async function unsaveJob(jobId: string) {
  return apiRequest<{ message: string; job_id: string }>(
    `/api/jobs/${encodeURIComponent(jobId)}/save`,
    "DELETE"
  );
}

// Retrieve saved jobs.
export async function getSavedJobs(
  filters: Pick<JobFilters, "limit" | "offset"> = {}
): Promise<JobsResponse> {
  const query = buildParams(filters);

  return apiRequest<JobsResponse>(
    `/api/saved-jobs${query ? `?${query}` : ""}`
  );
}

// Record a job application.
export async function applyToJob(jobId: string) {
  return apiRequest<{
    message: string;
    application: {
      id: string;
      job_id: string;
      status: string;
    };
  }>(
    `/api/jobs/${encodeURIComponent(jobId)}/apply`,
    "POST"
  );
}

// Retrieve applications.
export async function getApplications(
  filters: Pick<JobFilters, "limit" | "offset"> = {}
): Promise<ApplicationsResponse> {
  const query = buildParams(filters);

  return apiRequest<ApplicationsResponse>(
    `/api/applications${query ? `?${query}` : ""}`
  );
}

// Update application status, notes or applied date.
export async function updateApplication(
  applicationId: string,
  updates: ApplicationUpdate
) {
  return apiRequest<{
    message: string;
    application: Application;
  }>(
    `/api/applications/${encodeURIComponent(applicationId)}`,
    "PATCH",
    updates
  );
}


export interface HiringContact {
  name: string;
  headline: string;
  title: string;
  company: string;
  location: string;
  linkedinUrl: string | null;
}

export interface HiringContactsResponse {
  contacts: HiringContact[];
  company?: string;
  message?: string;
}

export async function findHiringContacts(
  jobId: string
): Promise<HiringContactsResponse> {
  return apiRequest<HiringContactsResponse>(
    `/api/jobs/${encodeURIComponent(jobId)}/contacts`,
    "POST"
  );
}

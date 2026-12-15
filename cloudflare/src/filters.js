
const ALLOWED_JOB_TYPES = new Set([
  "working_student",
  "internship",
  "thesis",
  "master_thesis"
]);

const TECH_KEYWORDS = [
  "artificial intelligence",
  "machine learning",
  "deep learning",
  "data science",
  "data analytics",
  "data engineering",
  "software development",
  "software engineer",
  "software developer",
  "backend",
  "frontend",
  "full stack",
  "python",
  "java",
  "sql",
  "nlp",
  "llm",
  "generative ai",
  "computer vision",
  "cloud computing",
  "devops",
  "cyber security",
  "cybersecurity",
  "data analyst",
  "programming",
  "ki-entwicklung",
  "ki-agenten",
  "informatik",
  "softwareentwicklung",
  "datenanalyse",
  "datenwissenschaft",
  "it-entwicklung",
  "webentwicklung"
];

function parseJSON(value, fallback) {
  if (value == null) return fallback;

  try {
    return typeof value === "string"
      ? JSON.parse(value)
      : value;
  } catch {
    return fallback;
  }
}

function getRawJob(job) {
  return parseJSON(job.raw_json, {}) || {};
}

function getLocation(job, raw) {
  return job.location || raw.location || {};
}

function getJobTypes(job, raw) {
  const types = parseJSON(job.types, raw.types || []);

  return new Set(
    Array.isArray(types) ? types : []
  );
}

function getSkills(job, raw) {
  const skills = parseJSON(
    job.skills,
    raw.skills || []
  );

  return Array.isArray(skills)
    ? skills.map(String).join(" ")
    : String(skills || "");
}

function getLanguages(job, raw) {
  return parseJSON(
    job.languages,
    raw.languages || {}
  ) || {};
}

function containsKeyword(text, keyword) {
  const escaped = keyword.replace(
    /[.*+?^${}()|[\]\\]/g,
    "\\$&"
  );

  const pattern = new RegExp(
    `(?<![\\p{L}\\p{N}_])${escaped}(?![\\p{L}\\p{N}_])`,
    "iu"
  );

  return pattern.test(text);
}

function getTechnicalMatches(job, raw) {
  const skillsText = getSkills(job, raw);

  const searchableText = [
    job.title || raw.title || "",
    job.sub_field || raw.sub_field || "",
    skillsText
  ].join(" ").toLowerCase();

  return TECH_KEYWORDS.filter(keyword =>
    containsKeyword(searchableText, keyword)
  );
}

function isAllowedJobType(jobTypes, title) {
  const titleLower = (title || "").toLowerCase();

  const thesisTitle = [
    "thesis",
    "masterarbeit",
    "abschlussarbeit"
  ].some(term => titleLower.includes(term));

  return (
    [...jobTypes].some(type =>
      ALLOWED_JOB_TYPES.has(type)
    ) || thesisTitle
  );
}

function getJobTypeLabel(jobTypes, title = "") {
  const titleLower = title.toLowerCase();
  const labels = [];

  if (jobTypes.has("working_student")) {
    labels.push("Werkstudent");
  }

  if (jobTypes.has("internship")) {
    labels.push("Internship");
  }

  if (
    jobTypes.has("thesis") ||
    jobTypes.has("master_thesis") ||
    titleLower.includes("thesis") ||
    titleLower.includes("masterarbeit") ||
    titleLower.includes("abschlussarbeit")
  ) {
    labels.push("Master's Thesis");
  }

  return labels.length ? labels.join(" / ") : "Other";
}

export function filterJobs(jobs) {
  const bestMatches = [];
  const otherMatches = [];
  const reviewJobs = [];

  for (const job of jobs) {
    const raw = getRawJob(job);

    const jobTypes = getJobTypes(job, raw);
    const title = job.title || raw.title || "";

    // 1. Job type
    if (!isAllowedJobType(jobTypes, title)) {
      continue;
    }

    // 2. Technical relevance
    const matchedKeywords = getTechnicalMatches(job, raw);

    if (matchedKeywords.length === 0) {
      continue;
    }

    // 3. Location and work mode
    // Accept jobs anywhere in Germany.
    const location = getLocation(job, raw);

    const country = (
      location.country_code || job.country_code || ""
    ).toUpperCase();

    const mode = (
      job.working_mode || raw.working_mode || ""
    ).toLowerCase();

    if (country !== "DE") {
      continue;
    }

    if (!["onsite", "hybrid", "remote"].includes(mode)) {
      continue;
    }

    const locationLabel =
      mode === "remote"
        ? "Remote - Germany"
        : `${location.city || job.city || "Germany"}, Germany`;

    // 4. Language requirements
    const languages = getLanguages(job, raw);

    const german = languages.german || "unknown";
    const english = languages.english || "unknown";

    const languageFlexible = [
      "optional",
      "not_required"
    ].includes(german);

    // 5. Job classification
    const isWorkingStudent = jobTypes.has("working_student");

    const result = {
      job,
      distance: null,
      location: locationLabel,
      keywords: matchedKeywords,
      german,
      english,
      language_flexible: languageFlexible,
      is_working_student: isWorkingStudent,
      job_type: getJobTypeLabel(jobTypes, title)
    };

    if (languageFlexible) {
      bestMatches.push(result);
    } else {
      otherMatches.push(result);
    }
  }

  // Prioritise Werkstudent jobs.
  function sortKey(a, b) {
    if (a.is_working_student !== b.is_working_student) {
      return a.is_working_student ? -1 : 1;
    }

    return 0;
  }

  bestMatches.sort(sortKey);
  otherMatches.sort(sortKey);

  return {
    best_matches: bestMatches,
    other_matches: otherMatches,
    review_jobs: reviewJobs,
    processed: jobs.length
  };
}

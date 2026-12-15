
const THRESHOLD = 60;

// Total weights = 100
const WEIGHTS = {
  title: 30,
  skills: 35,
  field: 15,
  study_fields: 10,
  study_levels: 5,
  job_type: 5
};

// Each concept is counted only once per component,
// even if multiple aliases match.
const HIGH_VALUE_GROUPS = [
  ["artificial intelligence", "ai"],
  ["machine learning", "ml"],
  ["deep learning"],
  ["computer vision"],
  ["natural language processing", "nlp"],
  ["large language models", "llm", "llms"],
  ["generative ai"],
  ["retrieval augmented generation", "rag"],
  ["pytorch"],
  ["tensorflow"],
  ["scikit learn"],
  ["data science"],
  ["data engineering"],
  ["software engineering"],
  ["software development"],
  ["software engineer", "software developer"],
  ["python"],
  ["java"],
  ["backend development", "backend"],
  ["frontend development", "frontend"],
  ["full stack development", "full stack"],
  ["sql"],
  ["c plus plus", "cpp"],
  ["c sharp", "csharp"]
];

const MEDIUM_VALUE_GROUPS = [
  ["data analytics", "data analysis"],
  ["data analyst"],
  ["business intelligence"],
  ["etl"],
  ["apache spark", "spark"],
  ["hadoop"],
  ["react"],
  ["node js", "nodejs"],
  ["javascript"],
  ["typescript"],
  ["docker"],
  ["kubernetes"],
  ["cloud computing", "cloud"],
  ["aws"],
  ["azure"],
  ["google cloud"],
  ["devops"],
  ["cybersecurity", "cyber security"],
  ["linux"],
  ["database"],
  ["machine learning operations", "mlops"],
  ["data visualization"],
  ["power bi"],
  ["tableau"],
  ["api development", "web services"],
  ["web development"],
  ["software architecture"],
  ["federated learning"],
  ["machine unlearning"]
];

const SUPPORTING_GROUPS = [
  ["automation"],
  ["digitalization"],
  ["digital transformation"],
  ["programming"],
  ["informatics", "computer science", "informatik"],
  ["softwareentwicklung"],
  ["datenanalyse"],
  ["datenwissenschaft"],
  ["ki entwicklung"],
  ["ki agenten"],
  ["webentwicklung"],
  ["it entwicklung"]
];

// --------------------------------------------------
// HELPERS
// --------------------------------------------------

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

function getDetails(job, raw) {
  return parseJSON(
    job.details,
    raw.details || {}
  ) || {};
}

function normalize(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[_-]/g, " ")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function toText(value) {
  if (Array.isArray(value)) {
    return value.map(toText).join(" ");
  }

  if (value && typeof value === "object") {
    return Object.values(value).map(toText).join(" ");
  }

  return String(value || "");
}

function getField(job, raw, field) {
  return job[field] ?? raw[field] ?? "";
}

function getSkills(job, raw) {
  return parseJSON(
    job.skills,
    raw.skills || []
  );
}

function getTypes(job, raw) {
  return parseJSON(
    job.types,
    raw.types || []
  );
}

function getStudyFields(details) {
  return details.study_fields || [];
}

function getStudyLevels(details) {
  return details.study_levels || [];
}

// --------------------------------------------------
// KEYWORD MATCHING
// --------------------------------------------------

function containsPhrase(text, phrase) {
  const normalizedText = ` ${normalize(text)} `;
  const normalizedPhrase = ` ${normalize(phrase)} `;

  return normalizedText.includes(normalizedPhrase);
}

function findConceptMatches(text, groups) {
  const matches = [];

  for (const group of groups) {
    const matched = group.some(keyword =>
      containsPhrase(text, keyword)
    );

    if (matched) {
      // Return one canonical keyword per concept.
      matches.push(group[0]);
    }
  }

  return matches;
}

function scoreConcepts(text, maxScore) {
  const high = findConceptMatches(
    text,
    HIGH_VALUE_GROUPS
  );

  const medium = findConceptMatches(
    text,
    MEDIUM_VALUE_GROUPS
  );

  const supporting = findConceptMatches(
    text,
    SUPPORTING_GROUPS
  );

  const rawScore =
    high.length * 10 +
    medium.length * 5 +
    supporting.length * 2;

  return {
    score: Math.min(maxScore, rawScore),
    matched_keywords: [
      ...high,
      ...medium,
      ...supporting
    ]
  };
}

// --------------------------------------------------
// STUDY FIELD SCORING
// --------------------------------------------------

const RELEVANT_STUDY_FIELDS = [
  "computer science",
  "business informatics",
  "data science",
  "informatics"
];

function scoreStudyFields(studyFields) {
  const text = normalize(toText(studyFields));

  const matches = RELEVANT_STUDY_FIELDS.filter(field =>
    containsPhrase(text, field)
  );

  return {
    score: Math.min(10, matches.length * 5),
    matched_keywords: matches
  };
}

// --------------------------------------------------
// STUDY LEVEL SCORING
// --------------------------------------------------

function scoreStudyLevels(studyLevels) {
  const levels = Array.isArray(studyLevels)
    ? studyLevels.map(normalize)
    : [];

  const relevant = levels.filter(level =>
    ["bachelor", "master"].includes(level)
  );

  return {
    score: relevant.length > 0 ? 5 : 0,
    matched_keywords: relevant
  };
}

// --------------------------------------------------
// JOB TYPE SCORING
// --------------------------------------------------

function scoreJobType(job, raw) {
  const types = getTypes(job, raw);

  const normalizedTypes = Array.isArray(types)
    ? types.map(normalize)
    : [];

  const title = normalize(
    getField(job, raw, "title")
  );

  const isWorkingStudent =
    normalizedTypes.includes("working student") ||
    title.includes("werkstudent");

  const isInternship =
    normalizedTypes.includes("internship") ||
    title.includes("internship") ||
    title.includes("praktikum");

  const isThesis =
    normalizedTypes.includes("thesis") ||
    normalizedTypes.includes("master thesis") ||
    title.includes("thesis") ||
    title.includes("masterarbeit") ||
    title.includes("abschlussarbeit");

  if (isWorkingStudent) {
    return {
      score: 5,
      matched_keywords: ["working student"]
    };
  }

  if (isInternship || isThesis) {
    return {
      score: 4,
      matched_keywords: [
        isInternship ? "internship" : "thesis"
      ]
    };
  }

  return {
    score: 0,
    matched_keywords: []
  };
}

// --------------------------------------------------
// RELEVANCE LABEL
// --------------------------------------------------

function getRelevanceLabel(score) {
  if (score >= 80) return "Excellent";
  if (score >= 60) return "Relevant";
  if (score >= 40) return "Review";
  return "Low relevance";
}

// --------------------------------------------------
// SCORE ONE JOB
// --------------------------------------------------

export function scoreJob(job) {
  const raw = getRawJob(job);
  const details = getDetails(job, raw);

  const title = getField(job, raw, "title");

  const skills = getSkills(job, raw);

  const field = getField(job, raw, "field");
  const subField = getField(job, raw, "sub_field");

  const studyFields = getStudyFields(details);
  const studyLevels = getStudyLevels(details);

  const titleResult = scoreConcepts(
    title,
    WEIGHTS.title
  );

  const skillsResult = scoreConcepts(
    skills,
    WEIGHTS.skills
  );

  const fieldResult = scoreConcepts(
    `${field} ${subField}`,
    WEIGHTS.field
  );

  const studyFieldsResult = scoreStudyFields(
    studyFields
  );

  const studyLevelsResult = scoreStudyLevels(
    studyLevels
  );

  const jobTypeResult = scoreJobType(job, raw);

  const breakdown = {
    title: titleResult.score,
    skills: skillsResult.score,
    field: fieldResult.score,
    study_fields: studyFieldsResult.score,
    study_levels: studyLevelsResult.score,
    job_type: jobTypeResult.score
  };

  const totalScore = Math.min(
    100,
    Object.values(breakdown).reduce(
      (sum, value) => sum + value,
      0
    )
  );

  const matchedKeywords = [
    ...new Set([
      ...titleResult.matched_keywords,
      ...skillsResult.matched_keywords,
      ...fieldResult.matched_keywords,
      ...studyFieldsResult.matched_keywords,
      ...studyLevelsResult.matched_keywords,
      ...jobTypeResult.matched_keywords
    ])
  ];

  const languages = parseJSON(
    job.languages,
    raw.languages || {}
  ) || {};

  return {
    job,
    score: totalScore,
    relevance: getRelevanceLabel(totalScore),
    breakdown,
    matched_keywords: matchedKeywords,

    // Keep language information visible separately.
    language_requirements: {
      german: languages.german || "unknown",
      english: languages.english || "unknown"
    }
  };
}

// --------------------------------------------------
// SCORE ALL JOBS
// --------------------------------------------------

export function scoreJobs(jobs) {
  const scoredJobs = jobs.map(scoreJob);

  scoredJobs.sort((a, b) => b.score - a.score);

  return {
    scored_jobs: scoredJobs,

    excellent: scoredJobs.filter(
      item => item.score >= 80
    ),

    relevant: scoredJobs.filter(
      item => item.score >= 60 && item.score < 80
    ),

    review: scoredJobs.filter(
      item => item.score >= 40 && item.score < 60
    ),

    rejected: scoredJobs.filter(
      item => item.score < 40
    ),

    threshold: THRESHOLD,
    weights: WEIGHTS,
    total_processed: jobs.length
  };
}

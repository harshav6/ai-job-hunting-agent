import {
  saveJobs,
  getSyncValue,
  setSyncValue,
  queueNotifications
} from "./database.js";

import { scoreJobs } from "./scoring.js";
import { fetchJobsPage } from "./collector.js";
import { filterJobs } from "./filters.js";
import { dispatchPendingNotifications } from "./notifications.js";
import { sendTelegramMessage } from "./telegram.js";

const OVERLAP_HOURS = 72;
const FULL_SYNC_INTERVAL_HOURS = 24;
const MAX_PAGES_PER_RUN = 5;

// Test configuration
const TEST_TARGET_JOBS = 2000;
const TEST_MAX_PAGES = 10;

// --------------------------------------------------
// HELPERS
// --------------------------------------------------

function subtractHours(date, hours) {
  return new Date(
    date.getTime() - hours * 60 * 60 * 1000
  ).toISOString();
}

function getCompanyName(job) {
  return (
    job?.company?.name ||
    job?.company_name ||
    job?.company ||
    "Unknown"
  );
}

// --------------------------------------------------
// FETCH TEST DATA
// --------------------------------------------------

async function fetchTestJobs() {
  const allJobs = [];
  let nextUrl = null;
  let pagesFetched = 0;

  do {
    const page = await fetchJobsPage({
      url: nextUrl
    });

    const remaining = TEST_TARGET_JOBS - allJobs.length;

    allJobs.push(
      ...page.jobs.slice(0, remaining)
    );

    nextUrl = page.nextUrl;
    pagesFetched++;

    if (!page.jobs.length) {
      break;
    }

  } while (
    nextUrl &&
    allJobs.length < TEST_TARGET_JOBS &&
    pagesFetched < TEST_MAX_PAGES
  );

  return {
    jobs: allJobs,
    pagesFetched,
    nextUrl
  };
}

// --------------------------------------------------
// SYNC PROGRESS
// --------------------------------------------------

async function getProgress(db) {
  return db.prepare(
    "SELECT * FROM sync_progress WHERE id = 1"
  ).first();
}

async function saveProgress(db, progress) {
  await db.prepare(`
    INSERT INTO sync_progress
      (id, sync_type, next_url, since_timestamp, started_at, updated_at)
    VALUES (1, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      sync_type = excluded.sync_type,
      next_url = excluded.next_url,
      since_timestamp = excluded.since_timestamp,
      started_at = excluded.started_at,
      updated_at = excluded.updated_at
  `).bind(
    progress.sync_type,
    progress.next_url,
    progress.since_timestamp,
    progress.started_at,
    new Date().toISOString()
  ).run();
}

async function clearProgress(db) {
  await db.prepare(
    "DELETE FROM sync_progress WHERE id = 1"
  ).run();
}

// --------------------------------------------------
// START FULL OR INCREMENTAL SYNC
// --------------------------------------------------

async function startSync(db) {
  const now = new Date();

  const lastFull = await getSyncValue(
    db,
    "last_full_sync"
  );

  const fullDue = !lastFull ||
    now.getTime() - new Date(lastFull).getTime() >=
      FULL_SYNC_INTERVAL_HOURS * 60 * 60 * 1000;

  const lastSuccessful = await getSyncValue(
    db,
    "last_successful_sync"
  );

  const since = fullDue
    ? null
    : subtractHours(
        lastSuccessful ? new Date(lastSuccessful) : now,
        OVERLAP_HOURS
      );

  const progress = {
    sync_type: fullDue ? "FULL" : "INCREMENTAL",
    next_url: null,
    since_timestamp: since,
    started_at: now.toISOString()
  };

  await saveProgress(db, progress);

  return progress;
}

// --------------------------------------------------
// PROCESS ONE API PAGE
// --------------------------------------------------

async function processPage(db, progress) {
  const page = await fetchJobsPage({
    url: progress.next_url,
    since: progress.next_url
      ? null
      : progress.since_timestamp
  });

  const saved = await saveJobs(db, page.jobs);

  let filtered = {
    best_matches: [],
    other_matches: [],
    review_jobs: []
  };

  // Apply existing filters during BOTH full and incremental sync.
  if (page.jobs.length > 0) {
    const pageJobIds = [
      ...new Set(
        page.jobs
          .filter(job => job && job.id)
          .map(job => job.id)
      )
    ];

    if (pageJobIds.length > 0) {
      const result = await db.prepare(`
        SELECT *
        FROM jobs
        WHERE id IN (
          SELECT value FROM json_each(?)
        )
      `).bind(
        JSON.stringify(pageJobIds)
      ).all();

      filtered = filterJobs(result.results || []);

      // Queue only jobs passing the existing filters.
      const matchingIds = [
        ...filtered.best_matches,
        ...filtered.other_matches
      ].map(item => item.job.id);

      await queueNotifications(db, matchingIds);
    }
  }

  return {
    fetched: page.fetched,
    inserted: saved.inserted,
    skipped: saved.skipped,
    matching:
      filtered.best_matches.length +
      filtered.other_matches.length,
    nextUrl: page.nextUrl
  };
}

// --------------------------------------------------
// MAIN AGENT
// --------------------------------------------------

async function runAgent(env) {
  const db = env.DB;

  let progress = await getProgress(db);

  if (!progress) {
    progress = await startSync(db);
  }

  const currentSyncType = progress.sync_type;

  let totalFetched = 0;
  let totalInserted = 0;
  let totalSkipped = 0;
  let totalMatching = 0;

  for (let i = 0; i < MAX_PAGES_PER_RUN; i++) {
    const result = await processPage(db, progress);

    totalFetched += result.fetched;
    totalInserted += result.inserted;
    totalSkipped += result.skipped;
    totalMatching += result.matching;

    if (result.nextUrl) {
      progress.next_url = result.nextUrl;
      await saveProgress(db, progress);
    } else {
      const completedAt = new Date().toISOString();

      await setSyncValue(
        db,
        "last_successful_sync",
        completedAt
      );

      if (currentSyncType === "FULL") {
        await setSyncValue(
          db,
          "last_full_sync",
          completedAt
        );
      }

      await clearProgress(db);

      progress = null;
      break;
    }
  }

  const notifications = await dispatchPendingNotifications(
    db,
    env
  );

  return {
    success: true,
    sync_type: currentSyncType,
    jobs_fetched: totalFetched,
    jobs_inserted: totalInserted,
    jobs_skipped: totalSkipped,
    matching_jobs: totalMatching,
    sync_in_progress: Boolean(progress),
    next_page_available: Boolean(progress?.next_url),
    notifications
  };
}

// --------------------------------------------------
// DATABASE TEST
// --------------------------------------------------

async function runDatabaseTest(db) {
  const testId = `cloudflare-test-${crypto.randomUUID()}`;

  const sampleJob = {
    id: testId,
    title: "Test Machine Learning Engineer",
    company: {
      name: "Test Company",
      slug: "test-company"
    },
    location: {
      city: "Paderborn",
      country_code: "DE",
      latitude: 51.7189,
      longitude: 8.7575
    },
    types: ["working_student"],
    field: "Engineering",
    sub_field: "Machine Learning",
    working_mode: "hybrid",
    skills: ["Python", "Machine Learning"],
    languages: ["English"],
    url: "https://example.com/test-job"
  };

  try {
    const firstInsert = await saveJobs(db, [sampleJob]);
    const duplicateInsert = await saveJobs(db, [sampleJob]);

    const firstQueue = await queueNotifications(db, [testId]);
    const duplicateQueue = await queueNotifications(db, [testId]);

    const stored = await db.prepare(`
      SELECT id, title
      FROM jobs
      WHERE id = ?
    `).bind(testId).first();

    await db.prepare(
      "DELETE FROM notifications WHERE job_id = ?"
    ).bind(testId).run();

    await db.prepare(
      "DELETE FROM jobs WHERE id = ?"
    ).bind(testId).run();

    return {
      success: true,
      insertion: {
        first: firstInsert,
        duplicate: duplicateInsert
      },
      notifications: {
        first: firstQueue,
        duplicate: duplicateQueue
      },
      database_read_successful: Boolean(stored),
      test_record_cleaned_up: true
    };
  } catch (error) {
    try {
      await db.prepare(
        "DELETE FROM notifications WHERE job_id = ?"
      ).bind(testId).run();

      await db.prepare(
        "DELETE FROM jobs WHERE id = ?"
      ).bind(testId).run();
    } catch (cleanupError) {
      console.error("Test cleanup failed:", cleanupError);
    }

    throw error;
  }
}

// --------------------------------------------------
// FILTER TEST - 2000 JOBS
// --------------------------------------------------

async function runFetchTest() {
  const {
    jobs,
    pagesFetched,
    nextUrl
  } = await fetchTestJobs();

  const filtered = filterJobs(jobs);

  const bestMatches = filtered.best_matches;
  const otherMatches = filtered.other_matches;
  const reviewJobs = filtered.review_jobs;

  return {
    success: true,
    target_jobs: TEST_TARGET_JOBS,
    jobs_fetched: jobs.length,
    pages_fetched: pagesFetched,

    filter_counts: {
      best_matches: bestMatches.length,
      other_matches: otherMatches.length,
      review_jobs: reviewJobs.length,
      total_matches:
        bestMatches.length +
        otherMatches.length +
        reviewJobs.length
    },

    sample_best_matches: bestMatches.slice(0, 5).map(item => ({
      title: item.job.title,
      company: getCompanyName(item.job),
      location: item.location,
      keywords: item.keywords,
      german: item.german,
      english: item.english,
      job_type: item.job_type
    })),

    sample_other_matches: otherMatches.slice(0, 5).map(item => ({
      title: item.job.title,
      company: getCompanyName(item.job),
      location: item.location,
      keywords: item.keywords,
      german: item.german,
      english: item.english,
      job_type: item.job_type
    })),

    sample_review_jobs: reviewJobs.slice(0, 5).map(item => ({
      title: item.job.title,
      company: getCompanyName(item.job),
      reason: item.reason
    })),

    has_next_page: Boolean(nextUrl),
    target_reached: jobs.length >= TEST_TARGET_JOBS
  };
}

// --------------------------------------------------
// SCORING TEST - 2000 JOBS
// --------------------------------------------------

async function runScoringTest() {
  const {
    jobs,
    pagesFetched,
    nextUrl
  } = await fetchTestJobs();

  const result = scoreJobs(jobs);

  return {
    success: true,
    target_jobs: TEST_TARGET_JOBS,
    jobs_fetched: jobs.length,
    pages_fetched: pagesFetched,
    threshold: result.threshold,

    score_distribution: {
      excellent: result.excellent.length,
      relevant: result.relevant.length,
      review: result.review.length,
      rejected: result.rejected.length,
      accepted:
        result.excellent.length +
        result.relevant.length
    },

    top_30: result.scored_jobs.slice(0, 30).map(item => ({
      id: item.job.id,
      title: item.job.title,
      company: getCompanyName(item.job),
      score: item.score,
      relevance: item.relevance,
      breakdown: item.breakdown,
      matched_keywords: item.matched_keywords
    })),

    has_next_page: Boolean(nextUrl),
    target_reached: jobs.length >= TEST_TARGET_JOBS
  };
}

// --------------------------------------------------
// RAW JOB INSPECTION
// --------------------------------------------------

async function runInspectTest() {
  const { jobs, pagesFetched, nextUrl } = await fetchTestJobs();

  const targets = [
    {
      id: "2abc37ff-fee1-407c-afe1-194ce69dfac5",
      company: "DOCMAiTE"
    },
    {
      id: "eed5ce4d-8cf1-4992-8bfc-c0a8b10ab71a",
      company: "Fraunhofer ISST"
    },
    {
      id: "8bfa7399-903b-4384-9848-ba378d1afe12",
      company: "Airbus"
    }
  ];

  const inspected = targets.map(target => {
    const job = jobs.find(item => item.id === target.id);

    return {
      expected_company: target.company,
      found: Boolean(job),
      raw_job: job || null
    };
  });

  return {
    success: true,
    jobs_fetched: jobs.length,
    pages_fetched: pagesFetched,
    inspected,
    has_next_page: Boolean(nextUrl)
  };
}

// --------------------------------------------------
// HTTP ENDPOINTS
// --------------------------------------------------

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // Health check
    if (
      url.pathname === "/" &&
      request.method === "GET"
    ) {
      return Response.json({
        success: true,
        worker: "AI Job Hunting Agent",
        status: "running",
        sync: "scheduled"
      });
    }

    // Telegram test
    if (
      url.pathname === "/test-telegram" &&
      request.method === "POST"
    ) {
      try {
        await sendTelegramMessage(
          env,
          "AI Job Hunting Agent: Telegram connection successful!"
        );

        return Response.json({
          success: true,
          message: "Telegram test message sent."
        });
      } catch (error) {
        console.error("Telegram test failed:", error);

        return Response.json({
          success: false,
          error: error.message
        }, { status: 500 });
      }
    }

    // Database test
    if (
      url.pathname === "/test-database" &&
      request.method === "POST"
    ) {
      try {
        const result = await runDatabaseTest(env.DB);
        return Response.json(result);
      } catch (error) {
        console.error("Database test failed:", error);

        return Response.json({
          success: false,
          error: error.message
        }, { status: 500 });
      }
    }

    // Filter test
    if (
      url.pathname === "/test-fetch" &&
      request.method === "GET"
    ) {
      try {
        const result = await runFetchTest();
        return Response.json(result);
      } catch (error) {
        console.error("API fetch test failed:", error);

        return Response.json({
          success: false,
          error: error.message
        }, { status: 500 });
      }
    }

    // Scoring test
    if (
      url.pathname === "/test-score" &&
      request.method === "GET"
    ) {
      try {
        const result = await runScoringTest();
        return Response.json(result);
      } catch (error) {
        console.error("Scoring test failed:", error);

        return Response.json({
          success: false,
          error: error.message
        }, { status: 500 });
      }
    }

    // Raw job inspection
    if (
      url.pathname === "/inspect-jobs" &&
      request.method === "GET"
    ) {
      try {
        const result = await runInspectTest();
        return Response.json(result);
      } catch (error) {
        console.error("Job inspection failed:", error);

        return Response.json({
          success: false,
          error: error.message
        }, { status: 500 });
      }
    }

    // Protected manual sync
    if (
      url.pathname === "/manual-sync" &&
      request.method === "POST"
    ) {
      const authorization = request.headers.get("Authorization");

      if (
        !env.MANUAL_SYNC_SECRET ||
        authorization !== `Bearer ${env.MANUAL_SYNC_SECRET}`
      ) {
        return Response.json({
          success: false,
          error: "Unauthorized"
        }, { status: 401 });
      }

      try {
        const result = await runAgent(env);
        return Response.json(result);
      } catch (error) {
        console.error("Manual sync failed:", error);

        return Response.json({
          success: false,
          error: error.message || "Manual sync failed"
        }, { status: 500 });
      }
    }

    return Response.json({
      success: false,
      error: "Not found"
    }, { status: 404 });
  },

  // Scheduled execution
  async scheduled(event, env, ctx) {
    ctx.waitUntil(
      (async () => {
        console.log(
          "CRON STARTED:",
          new Date().toISOString()
        );

        try {
          const result = await runAgent(env);

          console.log(
            "CRON COMPLETED:",
            JSON.stringify(result)
          );
        } catch (error) {
          console.error(
            "SCHEDULED AGENT FAILED:",
            error
          );
        }
      })()
    );
  }
};

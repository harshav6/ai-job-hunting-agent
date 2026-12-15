
import { createAuth } from "./auth.js";
import { getMigrations } from "better-auth/db/migration";
import { handleProfile } from "./profile.js";
import { handleJobs } from "./jobs.js";
import { handleRecommendations } from "./recommendations.js";
import { handleJobManagement } from "./jobManagement.js";

const corsHeaders = {
  "Access-Control-Allow-Origin": "http://localhost:5173",
  "Access-Control-Allow-Credentials": "true",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization"
};

function withCors(response) {
  const headers = new Headers(response.headers);

  for (const [key, value] of Object.entries(corsHeaders)) {
    headers.set(key, value);
  }

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
}

export default {
  async fetch(request, env) {
    // Handle browser CORS preflight requests
    if (request.method === "OPTIONS") {
      return withCors(new Response(null, { status: 204 }));
    }

    try {
      const url = new URL(request.url);
      let response;

      // Health check
      if (url.pathname === "/api/health") {
        response = Response.json({
          status: "ok",
          service: "ai-job-platform-api"
        });

        return withCors(response);
      }

      const auth = createAuth(env);

      // Local development only: run database migrations
      if (
        url.pathname === "/api/migrate" &&
        request.method === "POST"
      ) {
        if (env.ENVIRONMENT !== "development") {
          return withCors(
            Response.json(
              { error: "Not available" },
              { status: 404 }
            )
          );
        }

        const migrations = await getMigrations(auth.options);
        await migrations.runMigrations();

        return withCors(
          Response.json({
            status: "migrations completed"
          })
        );
      }

      if (
  url.pathname === "/api/saved-jobs" ||
  url.pathname === "/api/applications" ||
  url.pathname.startsWith("/api/jobs/") ||
  url.pathname.startsWith("/api/applications/")
) {
  response = await handleJobManagement(request, env, auth);
  return withCors(response);
}

      // Jobs routes
      if (url.pathname === "/api/jobs") {
        response = await handleJobs(request, env, auth);
        return withCors(response);
      }

      // Personalised recommendations
if (url.pathname === "/api/recommendations") {
  response = await handleRecommendations(request, env, auth);
  return withCors(response);
}

      // Profile routes
      if (url.pathname.startsWith("/api/profile")) {
        response = await handleProfile(request, env, auth);
        return withCors(response);
      }

      // Better Auth routes
      response = await auth.handler(request);
      return withCors(response);

    } catch (error) {
      console.error("API error:", error);

      return withCors(
        Response.json(
          { error: "Internal server error" },
          { status: 500 }
        )
      );
    }
  }
};

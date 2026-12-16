
import { createAuth } from "./auth.js";
import { getMigrations } from "better-auth/db/migration";
import { handleProfile } from "./profile.js";
import { handleJobs } from "./jobs.js";
import { handleRecommendations } from "./recommendations.js";
import { handleJobManagement } from "./jobManagement.js";
import { handleContacts } from "./contacts.js";

function getAllowedOrigin(request, env) {
  const origin = request.headers.get("Origin");

  if (!origin) return null;

  const allowedOrigins = [
    "http://localhost:5173",
    env.FRONTEND_URL
  ].filter(Boolean);

  return allowedOrigins.includes(origin) ? origin : null;
}

function withCors(response, request, env) {
  const headers = new Headers(response.headers);
  const allowedOrigin = getAllowedOrigin(request, env);

  headers.set("Vary", "Origin");

  if (allowedOrigin) {
    headers.set("Access-Control-Allow-Origin", allowedOrigin);
    headers.set("Access-Control-Allow-Credentials", "true");
    headers.set(
      "Access-Control-Allow-Methods",
      "GET, POST, PUT, PATCH, DELETE, OPTIONS"
    );
    headers.set(
      "Access-Control-Allow-Headers",
      "Content-Type, Authorization"
    );
  }

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      if (!getAllowedOrigin(request, env)) {
        return new Response(null, { status: 403 });
      }

      return withCors(
        new Response(null, { status: 204 }),
        request,
        env
      );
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

        return withCors(response, request, env);
      }

      const auth = createAuth(env);

      // On-demand hiring contact discovery
      const contactsMatch = url.pathname.match(
        /^\/api\/jobs\/([^/]+)\/contacts$/
      );

      if (contactsMatch) {
        response = await handleContacts(
          request,
          env,
          auth,
          decodeURIComponent(contactsMatch[1])
        );

        return withCors(response, request, env);
      }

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
            ),
            request,
            env
          );
        }

        const migrations = await getMigrations(auth.options);
        await migrations.runMigrations();

        return withCors(
          Response.json({
            status: "migrations completed"
          }),
          request,
          env
        );
      }

      // Saved jobs and applications
      if (
        url.pathname === "/api/saved-jobs" ||
        url.pathname === "/api/applications" ||
        url.pathname.startsWith("/api/jobs/") ||
        url.pathname.startsWith("/api/applications/")
      ) {
        response = await handleJobManagement(request, env, auth);
        return withCors(response, request, env);
      }

      // Jobs
      if (url.pathname === "/api/jobs") {
        response = await handleJobs(request, env, auth);
        return withCors(response, request, env);
      }

      // Recommendations
      if (url.pathname === "/api/recommendations") {
        response = await handleRecommendations(request, env, auth);
        return withCors(response, request, env);
      }

      // Profile
      if (url.pathname.startsWith("/api/profile")) {
        response = await handleProfile(request, env, auth);
        return withCors(response, request, env);
      }

      // Better Auth
      response = await auth.handler(request);
      return withCors(response, request, env);

    } catch (error) {
      console.error("API error:", error);

      return withCors(
        Response.json(
          { error: "Internal server error" },
          { status: 500 }
        ),
        request,
        env
      );
    }
  }
};

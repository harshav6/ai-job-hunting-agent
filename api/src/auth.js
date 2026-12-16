
import { betterAuth } from "better-auth";

export function createAuth(env) {
  const trustedOrigins = [
    "http://localhost:5173",
    env.FRONTEND_URL
  ].filter(Boolean);

  return betterAuth({
    database: env.DB,
    baseURL: env.BETTER_AUTH_URL,
    secret: env.BETTER_AUTH_SECRET,

    trustedOrigins,

    emailAndPassword: {
      enabled: true,
      requireEmailVerification: false
    }
  });
}

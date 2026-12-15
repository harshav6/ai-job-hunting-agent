const API_URL = "http://localhost:8787";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
}

async function authRequest(
  endpoint: string,
  body?: Record<string, string>
) {
  const response = await fetch(`${API_URL}/api/auth/${endpoint}`, {
    method: body ? "POST" : "GET",
    credentials: "include",
    headers: body
      ? { "Content-Type": "application/json" }
      : undefined,
    body: body ? JSON.stringify(body) : undefined
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.message || data.error || "Something went wrong"
    );
  }

  return data;
}

export const authAPI = {
  register: (name: string, email: string, password: string) =>
    authRequest("sign-up/email", { name, email, password }),

  login: (email: string, password: string) =>
    authRequest("sign-in/email", { email, password }),

  getSession: () => authRequest("get-session"),

  logout: () => authRequest("sign-out", {})
};

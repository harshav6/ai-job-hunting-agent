
const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8787";

async function profileRequest(
  endpoint: string,
  method = "GET",
  body?: unknown
) {
  const response = await fetch(`${API_URL}/api/profile${endpoint}`, {
    method,
    credentials: "include",
    headers: body
      ? { "Content-Type": "application/json" }
      : undefined,
    body: body ? JSON.stringify(body) : undefined
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || data.message || "Profile request failed");
  }

  return data;
}

export const profileAPI = {
  get: () => profileRequest(""),

  saveEducation: (data: Record<string, unknown>) =>
    profileRequest("", "PUT", data),

  saveSkill: (skill_name: string, proficiency: string) =>
    profileRequest("/skills", "POST", { skill_name, proficiency }),

  saveLanguage: (language: string, proficiency: string) =>
    profileRequest("/languages", "POST", { language, proficiency }),

  savePreferences: (data: Record<string, unknown>) =>
    profileRequest("/preferences", "PUT", data)
};

import ThemeToggle from "./components/ThemeToggle";
import { useEffect, useState, type FormEvent } from "react";
import { authAPI, type AuthUser } from "./lib/auth";
import { profileAPI } from "./lib/profile";
import "./App.css";
import JobDashboard from "./components/JobDashboard";

type Screen = "loading" | "auth" | "onboarding" | "dashboard";
type Mode = "login" | "register";

type ProfileData = {
  profile?: Record<string, unknown> | null;
};

const steps = [
  "Education",
  "Skills & experience",
  "Languages",
  "Job preferences"
];

const allowedLevels = ["A1", "A2", "B1", "B2", "C1", "C2", "native"];

function parseList(value: string) {
  return value.split(",").map((item) => item.trim()).filter(Boolean);
}

function App() {
  const [screen, setScreen] = useState<Screen>("loading");
  const [mode, setMode] = useState<Mode>("login");
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [step, setStep] = useState(0);

  // Authentication fields
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  // Education
  const [university, setUniversity] = useState("");
  const [degree, setDegree] = useState("");
  const [fieldOfStudy, setFieldOfStudy] = useState("");
  const [studyLevel, setStudyLevel] = useState("Masters");
  const [graduationYear, setGraduationYear] = useState("");
  const [experienceYears, setExperienceYears] = useState("0");
  const [bio, setBio] = useState("");

  // Skills
  const [skills, setSkills] = useState("");

  // Languages
  const [languages, setLanguages] = useState("");

  // Preferences
  const [jobTypes, setJobTypes] = useState("");
  const [locations, setLocations] = useState("");
  const [workModes, setWorkModes] = useState("");
  const [fields, setFields] = useState("");
  const [germanLevel, setGermanLevel] = useState("A2");
  const [englishLevel, setEnglishLevel] = useState("C1");

  async function loadProfile() {
    const data: ProfileData = await profileAPI.get();

    if (data.profile) {
      setScreen("dashboard");
      return;
    }

    setScreen("onboarding");
  }

  useEffect(() => {
    authAPI.getSession()
      .then(async (data) => {
        if (data?.user) {
          setUser(data.user);
          await loadProfile();
        } else {
          setScreen("auth");
        }
      })
      .catch(() => setScreen("auth"));
  }, []);

  // Validate the current onboarding step
  function validateStep(): boolean {
    setError("");

    if (step === 0) {
      if (
        !university.trim() ||
        !degree.trim() ||
        !fieldOfStudy.trim() ||
        !graduationYear.trim()
      ) {
        setError("Please complete all required education fields.");
        return false;
      }

      const year = Number(graduationYear);

      if (
        !Number.isInteger(year) ||
        year < 1950 ||
        year > 2100
      ) {
        setError("Please enter a valid graduation year.");
        return false;
      }
    }

    if (step === 1) {
      if (!skills.trim()) {
        setError("Please add at least one skill.");
        return false;
      }

      const experience = Number(experienceYears);

      if (
        experienceYears.trim() === "" ||
        !Number.isFinite(experience) ||
        experience < 0 ||
        experience > 60
      ) {
        setError("Experience must be between 0 and 60 years.");
        return false;
      }

      const skillList = parseList(skills);

      if (
        skillList.some((item) => {
          const parts = item.split(":");
          return !parts[0]?.trim();
        })
      ) {
        setError("Please check your skill entries.");
        return false;
      }
    }

    if (step === 2) {
      if (!languages.trim()) {
        setError("Please add at least one language.");
        return false;
      }

      const languageList = parseList(languages);

      const invalidLanguage = languageList.some((item) => {
        const parts = item.split(":");
        const language = parts[0]?.trim();
        const proficiency = parts[1]?.trim();

        return !language || !proficiency;
      });

      if (invalidLanguage) {
        setError(
          "Use the format Language:Level, e.g. English:C1, German:A2."
        );
        return false;
      }
    }

    if (step === 3) {
      if (
        !jobTypes.trim() ||
        !locations.trim() ||
        !workModes.trim() ||
        !fields.trim()
      ) {
        setError("Please complete all job preference fields.");
        return false;
      }

      if (
        !allowedLevels.includes(germanLevel) ||
        !allowedLevels.includes(englishLevel)
      ) {
        setError("Please select valid language proficiency levels.");
        return false;
      }
    }

    return true;
  }

  async function handleAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const result =
        mode === "register"
          ? await authAPI.register(name, email, password)
          : await authAPI.login(email, password);

      setUser(result.user);
      await loadProfile();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Authentication failed"
      );
    } finally {
      setLoading(false);
    }
  }

  async function saveOnboarding() {
    // Validate the final step before saving anything
    if (!validateStep()) return;

    setError("");
    setLoading(true);

    try {
      // Save education and experience
      await profileAPI.saveEducation({
        university: university.trim(),
        degree: degree.trim(),
        field_of_study: fieldOfStudy.trim(),
        study_level: studyLevel,
        graduation_year: Number(graduationYear),
        experience_years: Number(experienceYears),
        bio: bio.trim()
      });

      // Save skills
      for (const item of parseList(skills)) {
        const [skillName, proficiency = "Intermediate"] = item
          .split(":")
          .map((part) => part.trim());

        if (skillName) {
          await profileAPI.saveSkill(skillName, proficiency);
        }
      }

      // Save languages
      for (const item of parseList(languages)) {
        const [language, proficiency] = item
          .split(":")
          .map((part) => part.trim());

        await profileAPI.saveLanguage(language, proficiency);
      }

      // Save job preferences
      await profileAPI.savePreferences({
        job_types: parseList(jobTypes),
        preferred_locations: parseList(locations),
        work_modes: parseList(workModes),
        preferred_fields: parseList(fields),
        german_level: germanLevel,
        english_level: englishLevel
      });

      setScreen("dashboard");
      setStep(0);

    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to save profile"
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleLogout() {
    try {
      await authAPI.logout();
      setUser(null);
      setPassword("");
      setScreen("auth");
      setError("");
    } catch {
      setError("Unable to sign out. Please try again.");
    }
  }

  if (screen === "loading") {
    return <div className="loading-screen">Loading your workspace...</div>;
  }

  // Authentication
  if (screen === "auth") {
    return (
      <main className="auth-layout">
        <div className="jp-global-theme-toggle">
  <ThemeToggle />
</div>
        <section className="hero-panel">
          <div className="hero-content">
            <div className="brand">
              <div className="brand-mark">J</div>
              <span>JobPilot</span>
            </div>

            <div className="hero-copy">
              <span className="eyebrow">YOUR CAREER, YOUR WAY</span>
              <h1>
                Find work that
                <br />
                moves you <span>forward.</span>
              </h1>
              <p>
                One place to discover opportunities, find the right fit,
                and manage your job search with intelligence.
              </p>
            </div>

            <div className="hero-footer">
              <span>Discover.</span>
              <span>Match.</span>
              <span>Grow.</span>
            </div>
          </div>
        </section>

        <section className="form-panel">
          <div className="auth-form-container">
            <div className="form-heading">
              <span className="eyebrow">
                {mode === "login" ? "WELCOME BACK" : "GET STARTED"}
              </span>

              <h2>
                {mode === "login"
                  ? "Sign in to your account"
                  : "Create your account"}
              </h2>

              <p>
                {mode === "login"
                  ? "Enter your details to continue your journey."
                  : "Let's get your job search started."}
              </p>
            </div>

            <form onSubmit={handleAuth}>
              {mode === "register" && (
                <div className="form-field">
                  <label htmlFor="name">Full name</label>
                  <input
                    id="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your name"
                    autoComplete="name"
                    required
                  />
                </div>
              )}

              <div className="form-field">
                <label htmlFor="email">Email address</label>
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  autoComplete="email"
                  required
                />
              </div>

              <div className="form-field">
                <label htmlFor="password">Password</label>
                <input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 8 characters"
                  autoComplete={
                    mode === "login" ? "current-password" : "new-password"
                  }
                  minLength={8}
                  required
                />
              </div>

              {error && <div className="error-message">{error}</div>}

              <button className="primary-button" disabled={loading}>
                {loading
                  ? "Please wait..."
                  : mode === "login"
                    ? "Sign in →"
                    : "Create account →"}
              </button>
            </form>

            <div className="switch-mode">
              {mode === "login"
                ? "Don't have an account?"
                : "Already have an account?"}

              <button
                type="button"
                onClick={() => {
                  setMode(mode === "login" ? "register" : "login");
                  setError("");
                }}
              >
                {mode === "login" ? "Create account" : "Sign in"}
              </button>
            </div>
          </div>
        </section>
      </main>
    );
  }

  // Onboarding
  if (screen === "onboarding") {
    return (
      <main className="onboarding-page">
        <header className="onboarding-header">
  <div className="brand">
    <div className="brand-mark">J</div>
    <span>JobPilot</span>
  </div>

  <div className="onboarding-header-actions">
    <ThemeToggle />
    <span className="onboarding-user">{user?.name}</span>
  </div>
</header>

        <section className="onboarding-container">
          <div className="onboarding-intro">
            <span className="eyebrow">LET'S PERSONALISE YOUR EXPERIENCE</span>
            <h1>Tell us about yourself.</h1>
            <p>
              A few details will help us find opportunities that match your
              background and goals.
            </p>
          </div>

          <div className="step-indicator">
            {steps.map((label, index) => (
              <div
                className={`step-item ${index <= step ? "active" : ""}`}
                key={label}
              >
                <div className="step-number">{index + 1}</div>
                <span>{label}</span>
              </div>
            ))}
          </div>

          <div className="onboarding-card">
            <div className="onboarding-card-heading">
              <span className="eyebrow">STEP {step + 1} OF 4</span>
              <h2>{steps[step]}</h2>
            </div>

            {step === 0 && (
              <div className="onboarding-fields">
                <div className="form-field">
                  <label>University *</label>
                  <input
                    value={university}
                    onChange={(e) => setUniversity(e.target.value)}
                    placeholder="e.g. Paderborn University"
                    required
                  />
                </div>

                <div className="form-field">
                  <label>Degree *</label>
                  <input
                    value={degree}
                    onChange={(e) => setDegree(e.target.value)}
                    placeholder="e.g. MSc Computer Science"
                    required
                  />
                </div>

                <div className="form-field">
                  <label>Field of study *</label>
                  <input
                    value={fieldOfStudy}
                    onChange={(e) => setFieldOfStudy(e.target.value)}
                    placeholder="e.g. Computer Science"
                    required
                  />
                </div>

                <div className="form-grid">
                  <div className="form-field">
                    <label>Study level</label>
                    <select
                      value={studyLevel}
                      onChange={(e) => setStudyLevel(e.target.value)}
                    >
                      <option value="Bachelors">Bachelor's</option>
                      <option value="Masters">Master's</option>
                      <option value="PhD">PhD</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>

                  <div className="form-field">
                    <label>Graduation year *</label>
                    <input
                      type="number"
                      min="1950"
                      max="2100"
                      value={graduationYear}
                      onChange={(e) => setGraduationYear(e.target.value)}
                      required
                    />
                  </div>
                </div>
              </div>
            )}

            {step === 1 && (
              <div className="onboarding-fields">
                <div className="form-field">
                  <label>Technical and professional skills *</label>
                  <textarea
                    rows={4}
                    value={skills}
                    onChange={(e) => setSkills(e.target.value)}
                    placeholder="Python:Advanced, Java:Intermediate, SQL:Beginner"
                    required
                  />

                  <span className="field-hint">
                    Separate skills with commas. Optionally add proficiency
                    after a colon.
                  </span>
                </div>

                <div className="form-field">
                  <label>Years of experience *</label>
                  <input
                    type="number"
                    min="0"
                    max="60"
                    step="0.5"
                    value={experienceYears}
                    onChange={(e) => setExperienceYears(e.target.value)}
                    required
                  />
                </div>

                <div className="form-field">
                  <label>Short professional introduction</label>
                  <textarea
                    rows={3}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="Tell employers a little about your interests and experience..."
                  />
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="onboarding-fields">
                <div className="form-field">
                  <label>Languages and proficiency *</label>
                  <textarea
                    rows={4}
                    value={languages}
                    onChange={(e) => setLanguages(e.target.value)}
                    placeholder="English:C1, German:A2"
                    required
                  />

                  <span className="field-hint">
                    Format: Language:Level, separated by commas.
                  </span>
                </div>

                <div className="form-grid">
                  <div className="form-field">
                    <label>German level</label>
                    <select
                      value={germanLevel}
                      onChange={(e) => setGermanLevel(e.target.value)}
                    >
                      {allowedLevels.map((level) => (
                        <option key={level} value={level}>
                          {level}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-field">
                    <label>English level</label>
                    <select
                      value={englishLevel}
                      onChange={(e) => setEnglishLevel(e.target.value)}
                    >
                      {allowedLevels.map((level) => (
                        <option key={level} value={level}>
                          {level}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="onboarding-fields">
                <div className="form-field">
                  <label>Job types *</label>
                  <input
                    value={jobTypes}
                    onChange={(e) => setJobTypes(e.target.value)}
                    placeholder="working_student, internship, thesis"
                    required
                  />
                </div>

                <div className="form-field">
                  <label>Preferred locations *</label>
                  <input
                    value={locations}
                    onChange={(e) => setLocations(e.target.value)}
                    placeholder="Paderborn, Bielefeld, Berlin"
                    required
                  />
                </div>

                <div className="form-field">
                  <label>Work modes *</label>
                  <input
                    value={workModes}
                    onChange={(e) => setWorkModes(e.target.value)}
                    placeholder="onsite, hybrid, remote"
                    required
                  />
                </div>

                <div className="form-field">
                  <label>Preferred fields *</label>
                  <textarea
                    rows={3}
                    value={fields}
                    onChange={(e) => setFields(e.target.value)}
                    placeholder="Software Engineering, Data Science, Marketing"
                    required
                  />
                </div>
              </div>
            )}

            {error && <div className="error-message">{error}</div>}

            <div className="wizard-actions">
              <button
                className="secondary-button"
                type="button"
                disabled={step === 0 || loading}
                onClick={() => {
                  setError("");
                  setStep((current) => current - 1);
                }}
              >
                Back
              </button>

              {step < 3 ? (
                <button
                  className="primary-button wizard-next"
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    if (validateStep()) {
                      setStep((current) => current + 1);
                    }
                  }}
                >
                  Continue →
                </button>
              ) : (
                <button
                  className="primary-button wizard-next"
                  type="button"
                  disabled={loading}
                  onClick={saveOnboarding}
                >
                  {loading ? "Saving profile..." : "Complete profile →"}
                </button>
              )}
            </div>
          </div>

          <p className="onboarding-footnote">
            Your information is used to personalise your job recommendations.
          </p>
        </section>
      </main>
    );
  }

  // Dashboard
return (
  <JobDashboard
    userName={user?.name || "User"}
    userEmail={user?.email || ""}
    onLogout={handleLogout}
  />
);
}
export default App;

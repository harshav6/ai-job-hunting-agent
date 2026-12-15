
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Plus,
  Save,
  GraduationCap,
  Code,
  Languages,
  BriefcaseBusiness
} from "lucide-react";
import { profileAPI } from "../lib/profile";
import ThemeToggle from "./ThemeToggle";

type Skill = {
  skill_name: string;
  proficiency: string;
};

type Language = {
  language: string;
  proficiency: string;
};

type Props = {
  onBack: () => void;
};

function parseArray(value: unknown): any[] {
  if (Array.isArray(value)) return value;

  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  return [];
}

export default function EditProfile({ onBack }: Props) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [education, setEducation] = useState({
    university: "",
    degree: "",
    field_of_study: "",
    study_level: "Masters",
    graduation_year: "",
    experience_years: "0",
    bio: ""
  });

  const [skills, setSkills] = useState<Skill[]>([]);
  const [languages, setLanguages] = useState<Language[]>([]);

  const [newSkill, setNewSkill] = useState("");
  const [newSkillLevel, setNewSkillLevel] = useState("Intermediate");
  const [newLanguage, setNewLanguage] = useState("");
  const [newLanguageLevel, setNewLanguageLevel] = useState("B2");

  const [preferences, setPreferences] = useState({
    job_types: ["working_student"],
    preferred_locations: [] as string[],
    work_modes: ["onsite", "hybrid", "remote"],
    preferred_fields: [] as string[],
    german_level: "A2",
    english_level: "C1",
    notifications_enabled: true
  });

  const [locationInput, setLocationInput] = useState("");
  const [fieldInput, setFieldInput] = useState("");

  useEffect(() => {
    async function loadProfile() {
      try {
        const data = await profileAPI.get();
        const profile = data.profile ?? data;
        const prefs = data.preferences ?? profile.preferences ?? {};

        setEducation({
          university: profile.university ?? "",
          degree: profile.degree ?? "",
          field_of_study: profile.field_of_study ?? "",
          study_level: profile.study_level ?? "Masters",
          graduation_year: profile.graduation_year?.toString() ?? "",
          experience_years: profile.experience_years?.toString() ?? "0",
          bio: profile.bio ?? ""
        });

        setSkills(
          parseArray(data.skills ?? profile.skills)
            .map((item: any) => ({
              skill_name: item.skill_name ?? item.name ?? "",
              proficiency: item.proficiency ?? "Intermediate"
            }))
            .filter((item: Skill) => item.skill_name)
        );

        setLanguages(
          parseArray(data.languages ?? profile.languages)
            .map((item: any) => ({
              language: item.language ?? item.name ?? "",
              proficiency: item.proficiency ?? "B1"
            }))
            .filter((item: Language) => item.language)
        );

        setPreferences({
          job_types: parseArray(prefs.job_types),
          preferred_locations: parseArray(prefs.preferred_locations),
          work_modes: parseArray(prefs.work_modes),
          preferred_fields: parseArray(prefs.preferred_fields),
          german_level: prefs.german_level ?? "",
          english_level: prefs.english_level ?? "",
          notifications_enabled:
            prefs.notifications_enabled !== 0 &&
            prefs.notifications_enabled !== false
        });
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Could not load your profile."
        );
      } finally {
        setLoading(false);
      }
    }

    loadProfile();
  }, []);

  function toggleArrayValue(
    key: "job_types" | "work_modes",
    value: string
  ) {
    setPreferences(current => ({
      ...current,
      [key]: current[key].includes(value)
        ? current[key].filter(item => item !== value)
        : [...current[key], value]
    }));
  }

  function addSkill() {
    const name = newSkill.trim();
    if (!name) return;

    setSkills(current => {
      const existing = current.find(
        item => item.skill_name.toLowerCase() === name.toLowerCase()
      );

      if (existing) {
        return current.map(item =>
          item === existing
            ? { ...item, proficiency: newSkillLevel }
            : item
        );
      }

      return [
        ...current,
        {
          skill_name: name,
          proficiency: newSkillLevel
        }
      ];
    });

    setNewSkill("");
  }

  function addLanguage() {
    const name = newLanguage.trim();
    if (!name) return;

    setLanguages(current => {
      const existing = current.find(
        item => item.language.toLowerCase() === name.toLowerCase()
      );

      if (existing) {
        return current.map(item =>
          item === existing
            ? { ...item, proficiency: newLanguageLevel }
            : item
        );
      }

      return [
        ...current,
        {
          language: name,
          proficiency: newLanguageLevel
        }
      ];
    });

    setNewLanguage("");
  }

  function addToList(
    key: "preferred_locations" | "preferred_fields",
    value: string
  ) {
    const clean = value.trim();
    if (!clean) return;

    setPreferences(current => ({
      ...current,
      [key]: current[key].some(
        item => item.toLowerCase() === clean.toLowerCase()
      )
        ? current[key]
        : [...current[key], clean]
    }));

    if (key === "preferred_locations") {
      setLocationInput("");
    } else {
      setFieldInput("");
    }
  }

  async function handleSave(event: React.FormEvent) {
    event.preventDefault();

    setSaving(true);
    setError("");
    setMessage("");

    try {
      await profileAPI.saveEducation({
        ...education,
        graduation_year: education.graduation_year
          ? Number(education.graduation_year)
          : null,
        experience_years: Number(education.experience_years || 0)
      });

      for (const skill of skills) {
        await profileAPI.saveSkill(
          skill.skill_name,
          skill.proficiency
        );
      }

      for (const language of languages) {
        await profileAPI.saveLanguage(
          language.language,
          language.proficiency
        );
      }

      await profileAPI.savePreferences(preferences);

      setMessage("Your profile has been saved successfully.");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not save your profile."
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="edit-profile-loading">
        Loading your profile...
      </div>
    );
  }

  return (
    <div className="edit-profile-page">
      <div className="edit-profile-toolbar">
        <button
          type="button"
          className="edit-profile-back"
          onClick={onBack}
        >
          <ArrowLeft size={17} />
          Back to dashboard
        </button>

        <ThemeToggle />
      </div>

      <div className="edit-profile-heading">
        <div className="edit-profile-eyebrow">
          YOUR ACCOUNT
        </div>

        <h1>Edit your profile</h1>

        <p>
          Help JobPilot find opportunities that match your background.
        </p>
      </div>

      {error && (
        <div className="edit-profile-message error">
          {error}
        </div>
      )}

      {message && (
        <div className="edit-profile-message success">
          {message}
        </div>
      )}

      <form onSubmit={handleSave}>
        <section className="edit-profile-section">
          <h2>
            <GraduationCap size={19} />
            Education
          </h2>

          <div className="edit-profile-grid">
            <div className="edit-profile-field">
              <label>University</label>
              <input
                value={education.university}
                onChange={e =>
                  setEducation({
                    ...education,
                    university: e.target.value
                  })
                }
                placeholder="e.g. University of Paderborn"
              />
            </div>

            <div className="edit-profile-field">
              <label>Degree</label>
              <input
                value={education.degree}
                onChange={e =>
                  setEducation({
                    ...education,
                    degree: e.target.value
                  })
                }
                placeholder="e.g. MSc Computer Science"
              />
            </div>

            <div className="edit-profile-field">
              <label>Field of study</label>
              <input
                value={education.field_of_study}
                onChange={e =>
                  setEducation({
                    ...education,
                    field_of_study: e.target.value
                  })
                }
                placeholder="e.g. Computer Science"
              />
            </div>

            <div className="edit-profile-field">
              <label>Study level</label>
              <select
                value={education.study_level}
                onChange={e =>
                  setEducation({
                    ...education,
                    study_level: e.target.value
                  })
                }
              >
                <option value="Bachelors">Bachelor's</option>
                <option value="Masters">Master's</option>
                <option value="PhD">PhD</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div className="edit-profile-field">
              <label>Expected graduation year</label>
              <input
                type="number"
                min="2000"
                max="2100"
                value={education.graduation_year}
                onChange={e =>
                  setEducation({
                    ...education,
                    graduation_year: e.target.value
                  })
                }
                placeholder="e.g. 2028"
              />
            </div>

            <div className="edit-profile-field">
              <label>Years of experience</label>
              <input
                type="number"
                min="0"
                step="0.5"
                value={education.experience_years}
                onChange={e =>
                  setEducation({
                    ...education,
                    experience_years: e.target.value
                  })
                }
              />
            </div>
          </div>

          <div className="edit-profile-field edit-profile-bio">
            <label>About you</label>
            <textarea
              value={education.bio}
              onChange={e =>
                setEducation({
                  ...education,
                  bio: e.target.value
                })
              }
              placeholder="Briefly describe your background and career interests..."
            />
          </div>
        </section>

        <section className="edit-profile-section">
          <h2>
            <Code size={19} />
            Skills
          </h2>

          <div className="edit-profile-add-row">
            <input
              value={newSkill}
              onChange={e => setNewSkill(e.target.value)}
              placeholder="Add a skill, e.g. Python"
            />

            <select
              value={newSkillLevel}
              onChange={e => setNewSkillLevel(e.target.value)}
            >
              <option>Beginner</option>
              <option>Intermediate</option>
              <option>Advanced</option>
              <option>Expert</option>
            </select>

            <button type="button" onClick={addSkill}>
              <Plus size={16} /> Add
            </button>
          </div>

          <div className="edit-profile-tags">
            {skills.map((skill, index) => (
              <span className="edit-profile-tag skill-tag" key={index}>
                {skill.skill_name} · {skill.proficiency}
              </span>
            ))}
          </div>
        </section>

        <section className="edit-profile-section">
          <h2>
            <Languages size={19} />
            Languages
          </h2>

          <div className="edit-profile-add-row">
            <input
              value={newLanguage}
              onChange={e => setNewLanguage(e.target.value)}
              placeholder="e.g. German"
            />

            <select
              value={newLanguageLevel}
              onChange={e => setNewLanguageLevel(e.target.value)}
            >
              {["A1", "A2", "B1", "B2", "C1", "C2", "Native"].map(level => (
                <option key={level}>{level}</option>
              ))}
            </select>

            <button type="button" onClick={addLanguage}>
              <Plus size={16} /> Add
            </button>
          </div>

          <div className="edit-profile-tags">
            {languages.map((language, index) => (
              <span className="edit-profile-tag language-tag" key={index}>
                {language.language} · {language.proficiency}
              </span>
            ))}
          </div>
        </section>

        <section className="edit-profile-section">
          <h2>
            <BriefcaseBusiness size={19} />
            Job preferences
          </h2>

          <label className="edit-profile-label">Job types</label>

          <div className="edit-profile-checkboxes">
            {[
              ["working_student", "Working student"],
              ["internship", "Internship"],
              ["thesis", "Thesis"],
              ["full_time", "Full-time"]
            ].map(([value, label]) => (
              <label className="edit-profile-checkbox" key={value}>
                <input
                  type="checkbox"
                  checked={preferences.job_types.includes(value)}
                  onChange={() => toggleArrayValue("job_types", value)}
                />
                {label}
              </label>
            ))}
          </div>

          <label className="edit-profile-label">Work modes</label>

          <div className="edit-profile-checkboxes">
            {["onsite", "hybrid", "remote"].map(mode => (
              <label className="edit-profile-checkbox" key={mode}>
                <input
                  type="checkbox"
                  checked={preferences.work_modes.includes(mode)}
                  onChange={() => toggleArrayValue("work_modes", mode)}
                />
                {mode.charAt(0).toUpperCase() + mode.slice(1)}
              </label>
            ))}
          </div>

          <label className="edit-profile-label">Preferred locations</label>

          <div className="edit-profile-add-row">
            <input
              value={locationInput}
              onChange={e => setLocationInput(e.target.value)}
              placeholder="e.g. Paderborn, Bielefeld, Germany"
              onKeyDown={e => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addToList("preferred_locations", locationInput);
                }
              }}
            />

            <button
              type="button"
              onClick={() =>
                addToList("preferred_locations", locationInput)
              }
            >
              <Plus size={16} /> Add
            </button>
          </div>

          <div className="edit-profile-tags">
            {preferences.preferred_locations.map(location => (
              <span className="edit-profile-tag neutral-tag" key={location}>
                {location}
              </span>
            ))}
          </div>

          <label className="edit-profile-label">Preferred fields</label>

          <div className="edit-profile-add-row">
            <input
              value={fieldInput}
              onChange={e => setFieldInput(e.target.value)}
              placeholder="e.g. AI, Data Science, Software Engineering"
              onKeyDown={e => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addToList("preferred_fields", fieldInput);
                }
              }}
            />

            <button
              type="button"
              onClick={() =>
                addToList("preferred_fields", fieldInput)
              }
            >
              <Plus size={16} /> Add
            </button>
          </div>

          <div className="edit-profile-tags">
            {preferences.preferred_fields.map(field => (
              <span className="edit-profile-tag neutral-tag" key={field}>
                {field}
              </span>
            ))}
          </div>

          <div className="edit-profile-grid edit-profile-language-levels">
            <div className="edit-profile-field">
              <label>German level</label>
              <select
                value={preferences.german_level}
                onChange={e =>
                  setPreferences({
                    ...preferences,
                    german_level: e.target.value
                  })
                }
              >
                {["", "A1", "A2", "B1", "B2", "C1", "C2", "Native"].map(level => (
                  <option key={level} value={level}>
                    {level || "Not specified"}
                  </option>
                ))}
              </select>
            </div>

            <div className="edit-profile-field">
              <label>English level</label>
              <select
                value={preferences.english_level}
                onChange={e =>
                  setPreferences({
                    ...preferences,
                    english_level: e.target.value
                  })
                }
              >
                {["", "A1", "A2", "B1", "B2", "C1", "C2", "Native"].map(level => (
                  <option key={level} value={level}>
                    {level || "Not specified"}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>

        <button
          type="submit"
          disabled={saving}
          className="edit-profile-save"
        >
          <Save size={17} />
          {saving ? "Saving..." : "Save profile"}
        </button>
      </form>
    </div>
  );
}


import {
  MapPin,
  BriefcaseBusiness,
  Clock3,
  ExternalLink,
  Building2
} from "lucide-react";

import type { Job } from "../../lib/jobs";
import type { DashboardTab } from "./Sidebar";

interface JobCardProps {
  job: Job;
  activeTab: DashboardTab;
  isSaved: boolean;
  isApplied: boolean;
  onToggleSave: (id: string) => void;
  onMarkApplied: (id: string) => void;
}

function formatDate(value?: string | null) {
  if (!value) return "Recently added";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Recently added";

  return date.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric"
  });
}

function getLocation(job: Job) {
  return [job.city, job.state, job.country_code]
    .filter(Boolean)
    .join(", ") || "Location not specified";
}

function formatSalary(salary: Job["salary"]) {
  if (!salary) return "";

  let value = salary;

  if (typeof value === "string") {
    try {
      value = JSON.parse(value);
    } catch {
      return value;
    }
  }

  if (typeof value !== "object" || value === null) {
    return String(value);
  }

  const data = value as {
    min?: number;
    max?: number;
    currency?: string;
    period?: string;
  };

  const formatter = new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency: data.currency || "EUR"
  });

  let amount = "";

  if (data.min != null && data.max != null) {
    amount = `${formatter.format(data.min)} – ${formatter.format(data.max)}`;
  } else if (data.min != null) {
    amount = `From ${formatter.format(data.min)}`;
  } else if (data.max != null) {
    amount = `Up to ${formatter.format(data.max)}`;
  }

  if (!amount) return "";

  const period = data.period
    ? `/${data.period.replace("hour", "hr").replace("month", "month")}`
    : "";

  return `${amount}${period}`;
}

function JobCard({
  job,
  activeTab,
  isSaved,
  isApplied,
  onToggleSave,
  onMarkApplied
}: JobCardProps) {
  return (
    <article className="jp-job-card">
      {/* Job heading */}
      <div className="jp-job-heading">
        <div className="jp-company-logo">
          {job.company_logo ? (
            <img src={job.company_logo} alt="" />
          ) : (
            <Building2 size={23} />
          )}
        </div>

        <div className="jp-job-title">
          <h3>{job.title}</h3>

          <span>
            {job.company_name || "Company not specified"}
          </span>

          {activeTab === "recommended" &&
            typeof job.match_score === "number" && (
              <div className="jp-match-score">
                {job.match_score}% match
              </div>
            )}
        </div>

        <button
          className={`jp-save ${isSaved ? "saved" : ""}`}
          onClick={() => onToggleSave(job.id)}
        >
          {isSaved ? "Saved ★" : "Save ☆"}
        </button>
      </div>

      {/* Job information */}
      <div className="jp-job-meta">
        <span>
          <MapPin size={15} />
          {getLocation(job)}
        </span>

        <span>
          <BriefcaseBusiness size={15} />
          {job.working_mode || "Not specified"}
        </span>

        <span>
          <Clock3 size={15} />
          {formatDate(job.first_seen_at || job.posted_at)}
        </span>
      </div>

      {/* Job types and field */}
      <div className="jp-job-tags">
        {(job.types || []).map((type, index) => (
          <span key={`${type}-${index}`}>
            {type.replaceAll("_", " ")}
          </span>
        ))}

        {job.field && <span>{job.field}</span>}
      </div>

      {/* Matched skills */}
      {activeTab === "recommended" &&
        job.matched_skills &&
        job.matched_skills.length > 0 && (
          <div className="jp-skills">
            {job.matched_skills.slice(0, 6).map((skill, index) => (
              <span key={`${skill}-${index}`}>
                Matched: {skill}
              </span>
            ))}
          </div>
        )}

      {/* Job skills */}
      {job.skills?.length > 0 && (
        <div className="jp-skills">
          {job.skills.slice(0, 6).map((skill, index) => (
            <span key={`${skill}-${index}`}>
              {skill}
            </span>
          ))}
        </div>
      )}

      {/* Job footer */}
      <div className="jp-job-footer">
        <span>{formatSalary(job.salary)}</span>

        <div>
          <button
            className="jp-applied-button"
            onClick={() => onMarkApplied(job.id)}
            disabled={isApplied}
          >
            {isApplied ? "Applied" : "Mark applied"}
          </button>

          {(job.apply_url || job.job_url) && (
            <a
              className="jp-apply-button"
              href={job.apply_url || job.job_url || "#"}
              target="_blank"
              rel="noreferrer"
            >
              View job
              <ExternalLink size={15} />
            </a>
          )}
        </div>
      </div>
    </article>
  );
}

export default JobCard;

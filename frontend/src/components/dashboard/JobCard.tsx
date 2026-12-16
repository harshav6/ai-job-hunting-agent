
import { useState } from "react";

import {
  MapPin,
  BriefcaseBusiness,
  Clock3,
  ExternalLink,
  Building2,
  Users,
  Loader2,
  Search,
  AlertCircle
} from "lucide-react";

import type { Job } from "../../lib/jobs";
import {
  findHiringContacts,
  type HiringContact
} from "../../lib/jobs";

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
function formatSalary(salary: Job["salary"]): string {
  if (!salary) return "";

  let value: unknown = salary;

  if (typeof value === "string") {
    try {
      value = JSON.parse(value);
    } catch {
      return String(value);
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
    currency: data.currency || "EUR",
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
    ? `/${data.period.replace("hour", "hr")}`
    : "";

  return `${amount}${period}`;
}
function ContactResults({
  contacts
}: {
  contacts: HiringContact[];
}) {
  if (!contacts.length) {
    return (
      <p className="jp-contact-empty">
        No matching public recruiter profiles found.
      </p>
    );
  }

  return (
    <div className="jp-contact-results">
      {contacts.map((contact, index) => (
        <div
          className="jp-contact-person"
          key={`${contact.linkedinUrl || contact.name}-${index}`}
        >
          <div className="jp-contact-avatar">
            <Users size={19} />
          </div>

          <div className="jp-contact-info">
            <strong>{contact.name}</strong>

            {contact.headline && (
              <span>{contact.headline}</span>
            )}

            {!contact.headline && contact.title && (
              <span>{contact.title}</span>
            )}

            {contact.location && (
              <small>{contact.location}</small>
            )}

            {contact.linkedinUrl && (
              <a
                href={contact.linkedinUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                View LinkedIn profile
                <ExternalLink size={13} />
              </a>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

function JobCard({
  job,
  activeTab,
  isSaved,
  isApplied,
  onToggleSave,
  onMarkApplied
}: JobCardProps) {
  const [contacts, setContacts] = useState<HiringContact[]>([]);
  const [contactsOpen, setContactsOpen] = useState(false);
  const [contactsLoading, setContactsLoading] = useState(false);
  const [contactsError, setContactsError] = useState("");
  const [contactsSearched, setContactsSearched] = useState(false);

  async function handleFindContacts() {
    if (contactsSearched) {
      setContactsOpen(current => !current);
      return;
    }

    setContactsOpen(true);
    setContactsLoading(true);
    setContactsError("");

    try {
      const result = await findHiringContacts(job.id);

      setContacts(result.contacts || []);
      setContactsSearched(true);

      if (result.message) {
        setContactsError(result.message);
      }
    } catch (error) {
      setContactsError(
        error instanceof Error
          ? error.message
          : "Unable to find hiring contacts."
      );
    } finally {
      setContactsLoading(false);
    }
  }

  return (
    <article className="jp-job-card">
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
          type="button"
          className={`jp-save ${isSaved ? "saved" : ""}`}
          onClick={() => onToggleSave(job.id)}
        >
          {isSaved ? "Saved ★" : "Save ☆"}
        </button>
      </div>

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

      <div className="jp-job-tags">
        {(Array.isArray(job.types) ? job.types : []).map((type, index) => (
          <span key={`${type}-${index}`}>
            {type.replaceAll("_", " ")}
          </span>
        ))}

        {job.field && <span>{job.field}</span>}
      </div>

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

      {Array.isArray(job.skills) && job.skills.length > 0 && (
        <div className="jp-skills">
          {job.skills.slice(0, 6).map((skill, index) => (
            <span key={`${skill}-${index}`}>
              {skill}
            </span>
          ))}
        </div>
      )}

      <div className="jp-job-footer">
        <span>{formatSalary(job.salary)}</span>

        <div>
          <button
            type="button"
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

      {/* Hiring contacts */}
      <div className="jp-contacts-section">
        <button
          type="button"
          className="jp-contacts-button"
          onClick={handleFindContacts}
          disabled={contactsLoading || !job.company_name}
        >
          {contactsLoading ? (
            <Loader2 size={17} className="jp-spin" />
          ) : (
            <Search size={17} />
          )}

          {contactsLoading
            ? "Finding contacts..."
            : contactsSearched
              ? contactsOpen
                ? "Hide contacts"
                : "Show contacts"
              : "Find Hiring Contacts"}
        </button>

        {contactsOpen && (
          <div className="jp-contacts-panel">
            <div className="jp-contacts-heading">
              <div>
                <h4>
                  <Users size={17} />
                  Hiring contacts
                </h4>
                <span>{job.company_name}</span>
              </div>

              <ExternalLink size={22} />
            </div>

            {contactsLoading && (
              <p className="jp-contact-status">
                Searching public professional profiles...
              </p>
            )}

            {!contactsLoading && contactsError && (
              <p className="jp-contact-error">
                <AlertCircle size={16} />
                {contactsError}
              </p>
            )}

            {!contactsLoading && !contactsError && (
              <ContactResults contacts={contacts} />
            )}

            <small className="jp-contact-disclaimer">
              Public professional profiles only. These people
              are not necessarily responsible for this vacancy.
            </small>
          </div>
        )}
      </div>
    </article>
  );
}

export default JobCard;


import { Building2, RefreshCw } from "lucide-react";

import type { Job } from "../../lib/jobs";
import type { DashboardTab } from "./Sidebar";
import JobCard from "./JobCard";

interface JobListProps {
  jobs: Job[];
  activeTab: DashboardTab;
  loading: boolean;
  error: string;
  savedIds: string[];
  appliedIds: string[];
  onToggleSave: (id: string) => void;
  onMarkApplied: (id: string) => void;
  onRetry: () => void;
}

function JobList({
  jobs,
  activeTab,
  loading,
  error,
  savedIds,
  appliedIds,
  onToggleSave,
  onMarkApplied,
  onRetry
}: JobListProps) {
  if (error) {
    return (
      <div className="jp-error">
        {error}
        <button onClick={onRetry}>Try again</button>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="jp-empty">
        <RefreshCw className="jp-spinner" size={25} />
        <p>Loading opportunities...</p>
      </div>
    );
  }

  if (jobs.length === 0) {
    return (
      <div className="jp-empty">
        <Building2 size={32} />

        <h3>No jobs found</h3>

        <p>
          {activeTab === "saved"
            ? "Jobs you save will appear here."
            : activeTab === "applied"
              ? "Jobs you mark as applied will appear here."
              : activeTab === "recommended"
                ? "No jobs currently meet your matching threshold. Try updating your profile."
                : "Try changing your search or filters."}
        </p>
      </div>
    );
  }

  return (
    <div className="jp-job-list">
      {jobs.map((job) => (
        <JobCard
          key={job.id}
          job={job}
          activeTab={activeTab}
          isSaved={savedIds.includes(job.id)}
          isApplied={appliedIds.includes(job.id)}
          onToggleSave={onToggleSave}
          onMarkApplied={onMarkApplied}
        />
      ))}
    </div>
  );
}

export default JobList;

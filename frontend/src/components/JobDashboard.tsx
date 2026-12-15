
import { useState } from "react";
import { BriefcaseBusiness } from "lucide-react";

import EditProfile from "./EditProfile";

import Sidebar, {
  type DashboardTab
} from "./dashboard/Sidebar";

import DashboardHeader from "./dashboard/DashboardHeader";
import DashboardStats from "./dashboard/DashboardStats";
import JobFilters from "./dashboard/JobFilters";
import JobList from "./dashboard/JobList";
import Pagination from "./dashboard/Pagination";

import useDashboardJobs from "../hooks/dashboard/useDashboardJobs";

interface Props {
  userName: string;
  userEmail: string;
  onLogout: () => void;
}

function JobDashboard({
  userName,
  userEmail,
  onLogout
}: Props) {
  const [activeTab, setActiveTab] =
    useState<DashboardTab>("discover");

  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [appliedIds, setAppliedIds] = useState<string[]>([]);

  const [showProfile, setShowProfile] = useState(false);

  const {
    jobs,
    search,
    city,
    workMode,
    page,
    total,
    hasMore,
    loading,
    error,
    setPage,
    updateSearch,
    updateCity,
    updateWorkMode,
    loadJobs
  } = useDashboardJobs(activeTab);

  // Temporary frontend save functionality.
  const toggleSaved = (id: string) => {
    setSavedIds((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id]
    );
  };

  // Temporary frontend application functionality.
  const markApplied = (id: string) => {
    setAppliedIds((current) =>
      current.includes(id)
        ? current
        : [...current, id]
    );
  };

  // Filter currently loaded jobs for Saved and Applied tabs.
  const displayedJobs =
    activeTab === "saved"
      ? jobs.filter((job) => savedIds.includes(job.id))
      : activeTab === "applied"
        ? jobs.filter((job) => appliedIds.includes(job.id))
        : jobs;

  // Return to the first page when changing tabs.
  const handleTabChange = (tab: DashboardTab) => {
    setPage(0);
    setActiveTab(tab);
  };

  // Show Edit Profile page.
  if (showProfile) {
    return (
      <EditProfile
        onBack={() => setShowProfile(false)}
      />
    );
  }

  return (
    <main className="jp-layout">

      {/* Sidebar */}
      <Sidebar
        userName={userName}
        userEmail={userEmail}
        activeTab={activeTab}
        savedCount={savedIds.length}
        appliedCount={appliedIds.length}
        onTabChange={handleTabChange}
        onEditProfile={() => setShowProfile(true)}
        onLogout={onLogout}
      />

      {/* Main dashboard */}
      <section className="jp-main">

        {/* Header */}
        <DashboardHeader
          activeTab={activeTab}
          loading={loading}
          onRefresh={loadJobs}
        />

        {/* Welcome section */}
        <div className="jp-welcome">
          <div>
            <h2>
              Find your next opportunity, {userName.split(" ")[0]}.
            </h2>

            <p>
              Explore opportunities and keep your job search organised.
            </p>
          </div>

          <BriefcaseBusiness size={38} />
        </div>

        {/* Statistics */}
        <DashboardStats
          activeTab={activeTab}
          total={total}
          savedCount={savedIds.length}
          appliedCount={appliedIds.length}
        />

        {/* Discover filters */}
        {activeTab === "discover" && (
          <JobFilters
            search={search}
            city={city}
            workMode={workMode}
            onSearchChange={updateSearch}
            onCityChange={updateCity}
            onWorkModeChange={updateWorkMode}
          />
        )}

        {/* Job listings */}
        <JobList
          jobs={displayedJobs}
          activeTab={activeTab}
          loading={loading}
          error={error}
          savedIds={savedIds}
          appliedIds={appliedIds}
          onToggleSave={toggleSaved}
          onMarkApplied={markApplied}
          onRetry={loadJobs}
        />

        {/* Pagination */}
        {activeTab !== "saved" &&
          activeTab !== "applied" &&
          !loading &&
          !error && (
            <Pagination
              page={page}
              total={total}
              hasMore={hasMore}
              onPageChange={setPage}
            />
          )}

      </section>
    </main>
  );
}

export default JobDashboard;

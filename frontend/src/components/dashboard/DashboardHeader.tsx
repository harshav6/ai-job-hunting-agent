import { RefreshCw } from "lucide-react";
import type { DashboardTab } from "./Sidebar";
import ThemeToggle from "../ThemeToggle";

interface DashboardHeaderProps {
  activeTab: DashboardTab;
  loading: boolean;
  onRefresh: () => void;
}

const pageTitles: Record<DashboardTab, string> = {
  discover: "Discover opportunities",
  recommended: "Recommended for you",
  saved: "Your saved jobs",
  applied: "Your applications"
};

function DashboardHeader({
  activeTab,
  loading,
  onRefresh
}: DashboardHeaderProps) {
  return (
    <header className="jp-topbar">
      <div>
        <span className="jp-eyebrow">
          YOUR CAREER WORKSPACE
        </span>

        <h1>{pageTitles[activeTab]}</h1>
      </div>

      <div className="jp-header-actions">
        <ThemeToggle />

        <button
          className="jp-refresh"
          onClick={onRefresh}
          disabled={loading}
          title="Refresh jobs"
        >
          <RefreshCw size={17} />
          Refresh
        </button>
      </div>
    </header>
  );
}

export default DashboardHeader;

import type { DashboardTab } from "./Sidebar";

interface DashboardStatsProps {
  activeTab: DashboardTab;
  total: number;
  savedCount: number;
  appliedCount: number;
}

function DashboardStats({
  activeTab,
  total,
  savedCount,
  appliedCount
}: DashboardStatsProps) {
  return (
    <div className="jp-stats">
      <div className="jp-stat">
        <span>
          {activeTab === "recommended"
            ? "MATCHED JOBS"
            : "AVAILABLE JOBS"}
        </span>
        <strong>{total.toLocaleString()}</strong>
      </div>

      <div className="jp-stat">
        <span>SAVED</span>
        <strong>{savedCount}</strong>
      </div>

      <div className="jp-stat">
        <span>APPLIED</span>
        <strong>{appliedCount}</strong>
      </div>
    </div>
  );
}

export default DashboardStats;

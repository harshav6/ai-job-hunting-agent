
import { LogOut, UserRound } from "lucide-react";

export type DashboardTab =
  | "discover"
  | "recommended"
  | "saved"
  | "applied";

interface SidebarProps {
  userName: string;
  userEmail: string;
  activeTab: DashboardTab;
  savedCount: number;
  appliedCount: number;
  onTabChange: (tab: DashboardTab) => void;
  onEditProfile: () => void;
  onLogout: () => void;
}

function Sidebar({
  userName,
  userEmail,
  activeTab,
  savedCount,
  appliedCount,
  onTabChange,
  onEditProfile,
  onLogout
}: SidebarProps) {
  const tabs: { id: DashboardTab; label: string }[] = [
    { id: "discover", label: "Discover" },
    { id: "recommended", label: "Recommended" },
    { id: "saved", label: "Saved" },
    { id: "applied", label: "Applied" }
  ];

  return (
    <aside className="jp-sidebar">
      {/* Brand */}
      <div className="jp-brand">
        <div className="jp-brand-mark">J</div>
        <span>JobPilot</span>
      </div>

      <div className="jp-sidebar-label">WORKSPACE</div>

      {/* Navigation */}
      <nav className="jp-nav">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            className={activeTab === tab.id ? "active" : ""}
            onClick={() => onTabChange(tab.id)}
          >
            {tab.label}

            {tab.id === "saved" && savedCount > 0 && (
              <span className="jp-count">{savedCount}</span>
            )}

            {tab.id === "applied" && appliedCount > 0 && (
              <span className="jp-count">{appliedCount}</span>
            )}
          </button>
        ))}

        {/* Edit Profile */}
        <button onClick={onEditProfile}>
          <UserRound size={17} />
          Edit Profile
        </button>
      </nav>

      {/* User information and logout */}
      <div className="jp-sidebar-bottom">
        <div className="jp-user">
          <div className="jp-avatar">
            {userName.charAt(0).toUpperCase()}
          </div>

          <div className="jp-user-info">
            <strong>{userName}</strong>
            <span>{userEmail}</span>
          </div>
        </div>

        <button className="jp-logout" onClick={onLogout}>
          <LogOut size={17} />
          Sign out
        </button>
      </div>
    </aside>
  );
}

export default Sidebar;

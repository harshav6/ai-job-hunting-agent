
import { MapPin, Search } from "lucide-react";

interface JobFiltersProps {
  search: string;
  city: string;
  workMode: string;
  onSearchChange: (value: string) => void;
  onCityChange: (value: string) => void;
  onWorkModeChange: (value: string) => void;
}

function JobFilters({
  search,
  city,
  workMode,
  onSearchChange,
  onCityChange,
  onWorkModeChange
}: JobFiltersProps) {
  return (
    <div className="jp-filters">
      <div className="jp-search">
        <Search size={18} />

        <input
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder="Search job title, company or keyword..."
        />
      </div>

      <div className="jp-filter-field">
        <MapPin size={17} />

        <input
          value={city}
          onChange={(event) => onCityChange(event.target.value)}
          placeholder="City"
        />
      </div>

      <select
        value={workMode}
        onChange={(event) => onWorkModeChange(event.target.value)}
        aria-label="Work mode"
      >
        <option value="">All work modes</option>
        <option value="onsite">On-site</option>
        <option value="hybrid">Hybrid</option>
        <option value="remote">Remote</option>
      </select>
    </div>
  );
}

export default JobFilters;

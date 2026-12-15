
import { useCallback, useEffect, useState } from "react";

import {
  getJobs,
  getRecommendations,
  type Job
} from "../../lib/jobs";

import type { DashboardTab } from "../../components/dashboard/Sidebar";

const PAGE_SIZE = 20;

function useDashboardJobs(activeTab: DashboardTab) {
  const [jobs, setJobs] = useState<Job[]>([]);

  const [search, setSearch] = useState("");
  const [city, setCity] = useState("");
  const [workMode, setWorkMode] = useState("");

  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadJobs = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const filters = {
        limit: PAGE_SIZE,
        offset: page * PAGE_SIZE,
        ...(activeTab === "discover"
          ? {
              search,
              city,
              work_mode: workMode
            }
          : {})
      };

      const result =
        activeTab === "recommended"
          ? await getRecommendations(filters)
          : await getJobs(filters);

      setJobs(result.jobs);
      setTotal(result.pagination.total);
      setHasMore(result.pagination.has_more);

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load jobs"
      );

      setJobs([]);
      setTotal(0);
      setHasMore(false);

    } finally {
      setLoading(false);
    }
  }, [search, city, workMode, page, activeTab]);

  useEffect(() => {
    loadJobs();
  }, [loadJobs]);

  function updateSearch(value: string) {
    setSearch(value);
    setPage(0);
  }

  function updateCity(value: string) {
    setCity(value);
    setPage(0);
  }

  function updateWorkMode(value: string) {
    setWorkMode(value);
    setPage(0);
  }

  return {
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
  };
}

export default useDashboardJobs;

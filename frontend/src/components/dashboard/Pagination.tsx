
import { ChevronLeft, ChevronRight } from "lucide-react";

interface PaginationProps {
  page: number;
  total: number;
  hasMore: boolean;
  onPageChange: (page: number) => void;
}

function Pagination({
  page,
  total,
  hasMore,
  onPageChange
}: PaginationProps) {
  return (
    <div className="jp-pagination">
      <span>
        Page {page + 1} · {total.toLocaleString()} jobs
      </span>

      <div>
        <button
          disabled={page === 0}
          onClick={() => onPageChange(page - 1)}
        >
          <ChevronLeft size={17} />
          Previous
        </button>

        <button
          disabled={!hasMore}
          onClick={() => onPageChange(page + 1)}
        >
          Next
          <ChevronRight size={17} />
        </button>
      </div>
    </div>
  );
}

export default Pagination;

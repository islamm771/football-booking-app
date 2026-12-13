
import Link from "next/link";

type DataPaginationProps = {
  page: number;
  total: number;
  totalPages: number;
  getPageUrl: (page: number) => string;
  itemName?: string;
};

export default function DataPagination({
  page,
  total,
  totalPages,
  getPageUrl,
  itemName = "items",
}: DataPaginationProps) {
  const lastPage = Math.max(1, totalPages);
  const isFirstPage = page <= 1;
  const isLastPage = page >= lastPage;

  return (
    <div className="mt-5 flex items-center justify-between">
      <p className="text-sm text-zinc-400">
        Total: {total} {itemName}
      </p>

      <div className="flex items-center gap-3">
        <Link
          href={getPageUrl(Math.max(1, page - 1))}
          aria-disabled={isFirstPage}
          tabIndex={isFirstPage ? -1 : undefined}
          className={`rounded-lg border border-zinc-800 px-4 py-2 text-sm ${isFirstPage
            ? "pointer-events-none opacity-40"
            : "hover:bg-zinc-900"
            }`}
        >
          Previous
        </Link>

        <span className="text-sm text-zinc-400">
          {page} / {lastPage}
        </span>

        <Link
          href={getPageUrl(Math.min(lastPage, page + 1))}
          aria-disabled={isLastPage}
          tabIndex={isLastPage ? -1 : undefined}
          className={`rounded-lg border border-zinc-800 px-4 py-2 text-sm ${isLastPage
            ? "pointer-events-none opacity-40"
            : "hover:bg-zinc-900"
            }`}
        >
          Next
        </Link>
      </div>
    </div>
  );
}

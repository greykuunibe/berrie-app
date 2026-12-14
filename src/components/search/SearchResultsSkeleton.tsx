interface SearchResultsSkeletonProps {
  rows?: number;
}

export function SearchResultsSkeleton({ rows = 3 }: SearchResultsSkeletonProps) {
  return (
    <div
      className="flex flex-col gap-1 py-1"
      role="status"
      aria-label="Loading search results"
    >
      <span className="sr-only">Loading search results</span>
      {Array.from({ length: rows }, (_, index) => (
        <div
          key={index}
          aria-hidden="true"
          className="flex flex-col gap-2 px-3 py-2.5"
        >
          <div className="h-3 w-28 motion-safe:animate-pulse rounded bg-surface-2" />
          <div className="h-3 w-full motion-safe:animate-pulse rounded bg-surface-2" />
          <div className="h-3 w-4/5 motion-safe:animate-pulse rounded bg-surface-2" />
        </div>
      ))}
    </div>
  );
}

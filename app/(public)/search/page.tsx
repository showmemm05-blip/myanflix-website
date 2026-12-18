import { Suspense } from "react";

import { BrowseSurfaceSkeleton } from "@/components/browse/BrowseSurface";
import { SearchRoute } from "@/components/browse/AllMediaSearch";

/** All-media search and the scoped results linked from its tabs. */
export default function SearchPage() {
  return (
    <div className="mx-auto w-full max-w-[var(--mq-shell-width)] pt-6 max-desk:pt-4 max-desk:[--mq-gutter:16px]">
      <Suspense fallback={<BrowseSurfaceSkeleton />}>
        <SearchRoute />
      </Suspense>
    </div>
  );
}

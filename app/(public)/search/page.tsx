import { Suspense } from "react";

import { BrowseSurfaceSkeleton } from "@/components/browse/BrowseSurface";
import { SearchRoute } from "@/components/browse/AllMediaSearch";

/** All-media search and the scoped results linked from its tabs. */
export default function SearchPage() {
  return (
    <Suspense fallback={<BrowseSurfaceSkeleton />}>
      <SearchRoute />
    </Suspense>
  );
}

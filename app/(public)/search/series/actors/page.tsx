import { Suspense } from "react";
import { SeriesActors } from "@/components/browse/SeriesActors";

export default function SeriesActorsPage() {
  return (
    <Suspense fallback={<div className="min-h-[70vh]" aria-busy="true" />}>
      <SeriesActors />
    </Suspense>
  );
}

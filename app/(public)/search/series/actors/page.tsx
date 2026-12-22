import { Suspense } from "react";
import { SearchPeople } from "@/components/browse/SearchPeople";

export default function SearchPeoplePage() {
  return (
    <Suspense fallback={<div className="min-h-[70vh]" aria-busy="true" />}>
      <SearchPeople kind="series" />
    </Suspense>
  );
}

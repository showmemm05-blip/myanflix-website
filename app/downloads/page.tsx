import { Suspense } from "react";
import { DownloadsView } from "@/components/downloads/DownloadsView";
import { PageLoader } from "@/components/loading/Spinner";

// The normal RequireAuth gate waits on the network. Only this page can use
// the previously verified offline entitlement during an unreachable session.
export default function DownloadsPage() {
  return <Suspense fallback={<PageLoader />}><DownloadsView /></Suspense>;
}

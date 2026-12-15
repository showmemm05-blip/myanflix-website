"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { ForgotPasswordForm } from "@/components/auth/ForgotPasswordForm";
import { safeReturnTo } from "@/lib/auth/return-to";

/** "Forgot password?" (H-8, ForgotPassword board) — the same stage as /login, on the current code service. */
export default function ForgotPasswordPage() {
  return (
    <AuthLayout recovery>
      {/* useSearchParams needs its own Suspense boundary so the rest of the
          page can still be prerendered. */}
      <Suspense fallback={<ForgotPasswordForm />}>
        <ResetForm />
      </Suspense>
    </AuthLayout>
  );
}

/** Carries `?next=` through, so signing in after the reset still lands where the guest was headed. */
function ResetForm() {
  const searchParams = useSearchParams();
  return <ForgotPasswordForm returnTo={safeReturnTo(searchParams.get("next"))} />;
}

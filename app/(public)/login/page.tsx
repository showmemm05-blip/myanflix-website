"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { PhoneAuthForm } from "@/components/auth/PhoneAuthForm";
import { safeReturnTo } from "@/lib/auth/return-to";

export default function LoginPage() {
  return (
    <AuthLayout>
      <Suspense fallback={<PhoneAuthForm mode="signIn" />}>
        <LoginForm />
      </Suspense>
    </AuthLayout>
  );
}

function LoginForm() {
  const params = useSearchParams();
  return <PhoneAuthForm mode="signIn" returnTo={safeReturnTo(params.get("next"))} />;
}

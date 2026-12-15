import { redirect } from "next/navigation";
import { loginHref, safeReturnTo } from "@/lib/auth/return-to";

export default async function RegisterPage({ searchParams }: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const { next } = await searchParams;
  const returnTo = safeReturnTo(typeof next === "string" ? next : null);
  redirect(returnTo ? loginHref(returnTo) : "/login");
}

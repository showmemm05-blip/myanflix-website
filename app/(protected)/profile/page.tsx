"use client";

import { useRouter } from "next/navigation";
import { ProfileView, ProfileViewSkeleton } from "@/components/views/ProfileView";
import { useAuth } from "@/lib/context/auth-context";

export default function ProfilePage() {
  const { user, logout } = useAuth();
  const router = useRouter();

  if (!user) return <ProfileViewSkeleton />;

  return <ProfileView user={user} onLogout={() => { logout(); router.replace("/login"); }} />;
}

import type { Metadata } from "next";
import { ProfilePage } from "@/admin/system-pages";

export const metadata: Metadata = { title: "My profile" };

export default function MyProfilePage() {
  return <ProfilePage />;
}

import type { Metadata } from "next";
import { SettingsPage } from "@/admin/system-pages";

export const metadata: Metadata = { title: "Contact details" };

export default function ContactDetailsPage() {
  return <SettingsPage />;
}

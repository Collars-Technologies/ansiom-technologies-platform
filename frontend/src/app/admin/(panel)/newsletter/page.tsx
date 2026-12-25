import type { Metadata } from "next";
import { NewsletterPage } from "@/admin/system-pages";

export const metadata: Metadata = { title: "Newsletter" };

export default function SubscribersPage() {
  return <NewsletterPage />;
}

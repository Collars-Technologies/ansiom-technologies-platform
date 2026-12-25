import type { Metadata } from "next";
import { AuditPage } from "@/admin/system-pages";

export const metadata: Metadata = { title: "Activity log" };

export default function ActivityLogPage() {
  return <AuditPage />;
}

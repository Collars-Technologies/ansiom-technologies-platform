import type { Metadata } from "next";
import { Suspense } from "react";
import { Enquiries } from "@/admin/enquiries";

export const metadata: Metadata = { title: "Enquiries" };

export default function EnquiriesPage() {
  return (
    <Suspense>
      <Enquiries />
    </Suspense>
  );
}

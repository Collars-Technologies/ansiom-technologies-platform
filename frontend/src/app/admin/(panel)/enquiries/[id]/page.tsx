import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Enquiry } from "@/admin/enquiry";

export const metadata: Metadata = { title: "Enquiry" };

export default async function EnquiryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();
  return <Enquiry id={id} />;
}

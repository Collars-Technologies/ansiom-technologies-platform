import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { EditorPage } from "@/admin/editor-page";
import { OWN_PAGES, TITLES } from "@/admin/titles";

type Props = { params: Promise<{ resource: string; id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: TITLES[(await params).resource] };
}

/** Machines, guides, city pages and blog posts. */
export default async function RecordPage({ params }: Props) {
  const { resource, id } = await params;
  if (!OWN_PAGES.includes(resource) || !/^(new|\d+)$/.test(id)) notFound();
  return (
    <Suspense>
      <EditorPage key={`${resource}-${id}`} name={resource} id={id} />
    </Suspense>
  );
}

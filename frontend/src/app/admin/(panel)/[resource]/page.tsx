import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ResourcePage } from "@/admin/resource-page";
import { TITLES } from "@/admin/titles";

type Props = { params: Promise<{ resource: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => Object.keys(TITLES).map((resource) => ({ resource }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: TITLES[(await params).resource] };
}

export default async function SimpleListPage({ params }: Props) {
  const { resource } = await params;
  if (!(resource in TITLES)) notFound();
  return <ResourcePage key={resource} name={resource} />;
}

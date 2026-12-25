import type { Metadata } from "next";
import { MediaPage } from "@/admin/media-page";

export const metadata: Metadata = { title: "Files" };

export default function FilesPage() {
  return <MediaPage />;
}

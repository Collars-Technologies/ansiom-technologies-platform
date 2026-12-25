import { API_URL } from "@/lib/site";
import { api, ApiError, authorization, errorOf } from "./client";
import type { MediaFile, MediaKind } from "./types";

export const ACCEPT: Record<MediaKind, string> = {
  IMAGE: "image/jpeg,image/png,image/webp",
  VIDEO: "video/mp4,video/webm",
  MODEL_3D: ".glb",
  PDF: "application/pdf",
};
/** The API has the same limits. Checking here saves a long upload that would be refused. */
const MAX_MB: Record<MediaKind, number> = { IMAGE: 10, VIDEO: 100, MODEL_3D: 5, PDF: 20 };
const LARGE_SIDE = 2400;

/** Makes large camera photos smaller before sending. The website shows 2000 pixels at most. */
async function shrink(file: File): Promise<Blob> {
  if (file.type !== "image/jpeg") return file;
  try {
    const picture = await createImageBitmap(file);
    const scale = LARGE_SIDE / Math.max(picture.width, picture.height);
    if (scale >= 1) return file;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(picture.width * scale);
    canvas.height = Math.round(picture.height * scale);
    canvas.getContext("2d")!.drawImage(picture, 0, 0, canvas.width, canvas.height);
    return (await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.92))) ?? file;
  } catch {
    // Not a readable photo. The API says what is wrong with it.
    return file;
  }
}

interface Upload {
  file: File;
  kind: MediaKind;
  rightsConfirmed: boolean;
  /** Number of an existing file that gets this new content. */
  replaces?: number;
  onProgress: (part: number) => void;
}

export async function upload({ file, kind, rightsConfirmed, replaces, onProgress }: Upload): Promise<MediaFile> {
  const body = kind === "IMAGE" ? await shrink(file) : file;
  if (body.size > MAX_MB[kind] * 1024 * 1024) throw new ApiError(0, `This file is too large. The limit is ${MAX_MB[kind]} MB.`);
  // Renews an expired session first, so that a long upload is not refused at its end.
  await api.get(`/admin/media?kind=${kind}&size=1`);
  const query = new URLSearchParams({ name: file.name, rightsConfirmed: String(rightsConfirmed), ...(replaces ? {} : { kind }) });
  // fetch cannot report upload progress, so this uses the older way.
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open(replaces ? "PUT" : "POST", `${API_URL}/admin/media${replaces ? `/${replaces}/file` : ""}?${query}`);
    request.setRequestHeader("Authorization", authorization());
    request.setRequestHeader("Content-Type", "application/octet-stream");
    request.responseType = "json";
    request.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    request.onload = () => {
      if (request.status < 300 && request.response) resolve(request.response as MediaFile);
      else reject(errorOf(request.status, request.response));
    };
    request.onerror = () => reject(new ApiError(0, "The upload was interrupted. Please try again."));
    request.send(body);
  });
}

import type { ImageLoaderProps } from "next/image";

/** The API stores every photo in these widths, next to the large original. */
export const PHOTO_WIDTHS = [480, 960];

/** Picks a stored size, so no server has to resize photos while visitors wait. */
export default function imageLoader({ src, width }: ImageLoaderProps): string {
  const size = PHOTO_WIDTHS.find((stored) => width <= stored);
  return size && /\/images\/.+\.webp$/.test(src) ? src.replace(/\.webp$/, `-${size}.webp`) : src;
}

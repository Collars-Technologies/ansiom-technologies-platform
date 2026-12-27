import type { StaticImageData } from "next/image";
import type { ComponentProps } from "react";

/** The API stores every photo in these widths, next to the large original. */
const STORED_WIDTHS = [480, 960];
const ORIGINAL_WIDTH = 2000;

export function storedSizes(url: string): string | undefined {
  if (!/\/images\/.+\.webp$/.test(url)) return undefined;
  const small = STORED_WIDTHS.map((width) => `${url.replace(/\.webp$/, `-${width}.webp`)} ${width}w`);
  return [...small, `${url} ${ORIGINAL_WIDTH}w`].join(", ");
}

type Props = Omit<ComponentProps<"img">, "src" | "srcSet" | "alt"> & {
  src: string | StaticImageData;
  alt: string;
  /** Fills the box around it, which must be `relative`. Otherwise give width and height. */
  fill?: boolean;
};

/**
 * A picture that is loaded in the size the screen needs. Not next/image: the Cloudflare build ignores
 * its loader and would send the largest file to every phone.
 */
export function Picture({ src, alt, fill, className = "", loading = "lazy", ...rest }: Props) {
  const url = typeof src === "string" ? src : src.src;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      loading={loading}
      decoding="async"
      {...rest}
      className={fill ? `absolute inset-0 size-full ${className}` : className}
      alt={alt}
      // Before src: Safari starts loading as soon as it sees src.
      srcSet={storedSizes(url)}
      src={url}
    />
  );
}

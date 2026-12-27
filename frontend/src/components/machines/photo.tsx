"use client";

import { useTranslations } from "next-intl";
import { type ComponentProps, useCallback, useState } from "react";
import { Picture } from "@/components/ui/picture";

/** A machine photo. If it cannot be loaded, a short note appears instead of a broken picture. */
export function Photo({ src, alt, illustrative = false, ...rest }: Omit<ComponentProps<typeof Picture>, "fill" | "onError" | "ref"> & { illustrative?: boolean }) {
  const t = useTranslations("catalogue");
  const [failed, setFailed] = useState(false);
  // The picture may have failed before this code started, so look once when it attaches.
  const check = useCallback((image: HTMLImageElement | null) => {
    if (image?.complete && image.naturalWidth === 0 && image.currentSrc) setFailed(true);
  }, []);
  if (failed) {
    return <span className="absolute inset-0 grid place-items-center text-center font-semibold text-soft">{t("noPhoto")}</span>;
  }
  return (
    <>
      <Picture {...rest} ref={check} src={src} alt={alt} fill onError={() => setFailed(true)} />
      {illustrative && (
        <span className="absolute bottom-2 left-2 rounded-full border border-line bg-white px-2.5 py-0.5 text-xs font-semibold text-soft">
          {t("illustrative")}
        </span>
      )}
    </>
  );
}

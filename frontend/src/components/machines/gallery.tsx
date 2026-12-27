"use client";

import { doEarlyTap } from "@/components/ui/early-taps";
import { Picture } from "@/components/ui/picture";
import { useTranslations } from "next-intl";
import { useState } from "react";
import type { Photo as PhotoData } from "@/lib/api";
import { Photo } from "./photo";

/** Large photo with small ones below. The first photo is in the page from the start. */
export function Gallery({ photos, name }: { photos: PhotoData[]; name: string }) {
  const t = useTranslations("machine");
  const [index, setIndex] = useState(0);
  const photo = photos[index]!;
  return (
    <div className="min-w-0">
      <div className="relative aspect-4/3 overflow-hidden rounded-card bg-surface">
        <Photo
          key={photo.url}
          src={photo.url}
          alt={photo.alt || name}
          illustrative={photo.illustrative}
          sizes="(min-width: 1024px) 600px, 100vw"
          loading={index === 0 ? "eager" : "lazy"}
          fetchPriority={index === 0 ? "high" : undefined}
          className="object-contain p-4 mix-blend-multiply"
        />
      </div>
      {photos.length > 1 && (
        <ul ref={doEarlyTap} className="mt-3 flex gap-3 overflow-x-auto p-1">
          {photos.map((small, i) => (
            <li key={small.url}>
              <button
                type="button"
                aria-label={t("photo", { number: i + 1 })}
                aria-pressed={i === index}
                onClick={() => setIndex(i)}
                className="relative block size-18 overflow-hidden rounded-2xl border-2 border-line bg-surface aria-pressed:border-blue-700"
              >
                <Picture src={small.url} alt="" fill sizes="72px" className="object-contain p-1 mix-blend-multiply" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

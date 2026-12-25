import { useTranslations } from "next-intl";
import { ViewTransition } from "react";
import { Link } from "@/i18n/navigation";
import type { MachineCard as Machine } from "@/lib/api";
import { Photo } from "./photo";

/** Works in server pages and in the filterable catalogue. */
export function MachineCard({ machine, level = "h3" }: { machine: Machine; level?: "h2" | "h3" }) {
  const t = useTranslations("catalogue");
  const Heading = level;
  return (
    <article
      data-tilt="5"
      className="group relative flex h-full flex-col overflow-hidden rounded-card border border-line bg-white transition duration-250 ease-out-soft hover:shadow-raised"
    >
      <ViewTransition name={`machine-${machine.slug}`}>
        <div className="relative aspect-4/3 bg-surface">
          <MachinePhoto machine={machine} sizes="(min-width: 1024px) 400px, (min-width: 640px) 50vw, 100vw" />
        </div>
      </ViewTransition>
      <div className="flex flex-1 flex-col p-6">
        <p className="text-sm font-semibold text-gold-700">
          {machine.category.name}
          {machine.availability === "COMING_SOON" && ` · ${t("comingSoon")}`}
        </p>
        <Heading className="mt-1 text-h3">
          {/* The link covers the whole card, but screen readers hear only the name. */}
          <Link href={machine.path} className="after:absolute after:inset-0 after:rounded-card group-hover:text-blue-700">
            {machine.name}
          </Link>
        </Heading>
        <dl className="mt-4 grid gap-2 border-t border-line pt-4 text-sm">
          {machine.highlights.slice(0, 2).map((spec) => (
            <div key={spec.label}>
              <dt className="text-soft">{spec.label}</dt>
              <dd className="line-clamp-2 font-semibold text-ink tabular-nums">{spec.value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </article>
  );
}

export function MachinePhoto({ machine, sizes, first = false }: { machine: Machine; sizes: string; first?: boolean }) {
  const t = useTranslations("catalogue");
  if (!machine.image) {
    return (
      <p className="absolute inset-0 grid place-items-center border-b border-line text-center font-semibold text-soft">
        {t("noPhoto")}
      </p>
    );
  }
  return (
    <Photo
      src={machine.image.url}
      alt={machine.image.alt || machine.name}
      illustrative={machine.image.illustrative}
      sizes={sizes}
      loading={first ? "eager" : "lazy"}
      fetchPriority={first ? "high" : undefined}
      className="object-contain p-3 mix-blend-multiply"
    />
  );
}

export function MachineGrid({ machines }: { machines: Machine[] }) {
  return (
    <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {machines.map((machine) => (
        <li key={machine.slug} className="reveal">
          <MachineCard machine={machine} />
        </li>
      ))}
    </ul>
  );
}

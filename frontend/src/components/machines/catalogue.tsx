"use client";

import { LazyMotion, MotionConfig } from "motion/react";
import * as m from "motion/react-m";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { buttonClass } from "@/components/ui/button";
import { doEarlyTap } from "@/components/ui/early-taps";
import { Link } from "@/i18n/navigation";
import type { MachineCard as Machine } from "@/lib/api";
import { searchMachines } from "@/lib/search";
import { MachineCard } from "./machine-card";

const loadFeatures = () => import("./motion-features").then((module) => module.default);
const EASE = { duration: 0.25, ease: [0.22, 1, 0.36, 1] } as const;

interface Props {
  machines: Machine[];
  categories: { slug: string; name: string; count: number }[];
}

/** The page arrives with all machines in it. Filters then work in the browser, without waiting. */
export function Catalogue({ machines, categories }: Props) {
  const t = useTranslations("catalogue");
  const [category, setCategory] = useState("");
  const [query, setQuery] = useState("");
  const input = useRef<HTMLInputElement>(null);

  // Links such as /machines?category=lathes choose the filter. Read here so that the page stays static.
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const asked = params.get("category") ?? "";
    /* eslint-disable react-hooks/set-state-in-effect -- the address is only known in the browser */
    if (categories.some((c) => c.slug === asked)) setCategory(asked);
    // On a slow phone people type before this script runs. Those letters count too.
    if (!input.current?.value) setQuery(params.get("q") ?? "");
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [categories]);

  // React can miss letters typed in the moment it takes over the page. The browser itself never does.
  useEffect(() => {
    const field = input.current!;
    const listen = () => setQuery(field.value);
    if (field.value) listen();
    field.addEventListener("input", listen);
    return () => field.removeEventListener("input", listen);
  }, []);

  const show = (nextCategory: string, nextQuery: string) => {
    setCategory(nextCategory);
    setQuery(nextQuery);
    const params = new URLSearchParams();
    if (nextCategory) params.set("category", nextCategory);
    if (nextQuery.trim()) params.set("q", nextQuery.trim());
    const search = params.toString();
    window.history.replaceState(null, "", location.pathname + (search ? `?${search}` : ""));
  };

  const shown = searchMachines(machines, query).filter((machine) => !category || machine.category.slug === category);
  const chips = [{ slug: "", name: t("all"), count: machines.length }, ...categories];

  return (
    <LazyMotion features={loadFeatures} strict>
      <MotionConfig reducedMotion="user" transition={EASE}>
        <label htmlFor="catalogue-search" className="mb-1.5 block font-semibold text-ink">
          {t("search")}
        </label>
        <input
          ref={input}
          id="catalogue-search"
          type="search"
          value={query}
          onChange={(e) => show(category, e.target.value)}
          className="min-h-12 w-full max-w-xl rounded-input border border-control bg-white px-4 text-base text-ink"
        />
        <div ref={doEarlyTap} role="group" aria-label={t("filters")} className="mt-5 flex flex-wrap gap-2">
          {chips.map((chip) => {
            const active = chip.slug === category;
            return (
              <button
                key={chip.slug}
                type="button"
                aria-pressed={active}
                onClick={() => show(chip.slug, query)}
                className={`relative min-h-12 rounded-full border px-5 font-semibold transition-colors duration-150 ${
                  active ? "border-blue-700 text-white" : "border-control bg-white text-ink hover:border-blue-700 hover:text-blue-700"
                }`}
              >
                {active && <m.span layoutId="chip" className="absolute inset-0 rounded-full bg-blue-700" />}
                <span className="relative">
                  {chip.name} <span className="font-normal tabular-nums">{chip.count}</span>
                </span>
              </button>
            );
          })}
        </div>
        <p role="status" className="mt-8 mb-4 font-semibold text-ink">
          {t("results", { count: shown.length })}
        </p>
        {shown.length === 0 ? (
          <div className="rounded-card bg-surface p-8">
            <p>{t("noneText")}</p>
            <div className="mt-5 flex flex-wrap gap-3">
              <button type="button" onClick={() => show("", "")} className={buttonClass("primary")}>
                {t("clear")}
              </button>
              <AskLink />
            </div>
          </div>
        ) : (
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {shown.map((machine) => (
              <m.li key={machine.slug} layout="position" initial={false}>
                <MachineCard machine={machine} level="h2" />
              </m.li>
            ))}
          </ul>
        )}
      </MotionConfig>
    </LazyMotion>
  );
}

function AskLink() {
  const t = useTranslations("common");
  return (
    <Link href="/quote" className={buttonClass("outline")}>
      {t("quote")}
    </Link>
  );
}

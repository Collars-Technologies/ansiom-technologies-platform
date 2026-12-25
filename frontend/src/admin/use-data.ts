"use client";

import { useCallback, useEffect, useState } from "react";
import { api, messageOf } from "./client";
import type { Page } from "./types";

interface Stored<T> {
  path: string;
  data?: T;
  error?: string;
}

/** Loads one address. Data of an earlier address is kept on screen until the new data arrives. */
export function useData<T>(path: string | null, load: (path: string) => Promise<T> = api.get) {
  const [stored, setStored] = useState<Stored<T>>();
  const [round, setRound] = useState(0);

  useEffect(() => {
    if (!path) return;
    let current = true;
    load(path).then(
      (data) => current && setStored({ path, data }),
      (error: unknown) => current && setStored((old) => ({ path, data: old?.path === path ? old.data : undefined, error: messageOf(error) })),
    );
    return () => {
      current = false;
    };
  }, [path, round, load]);

  const reload = useCallback(() => setRound((n) => n + 1), []);
  const set = useCallback((data: T) => path && setStored({ path, data }), [path]);
  return { data: stored?.data, error: stored?.error, loading: path !== null && stored?.path !== path, reload, set };
}

/** The API sends at most 100 records at a time. */
export async function everyPage<T>(path: string): Promise<T[]> {
  const items: T[] = [];
  for (let page = 0; ; page++) {
    const part = await api.get<Page<T>>(`${path}?size=100&page=${page}`);
    items.push(...part.items);
    if (page + 1 >= part.totalPages) return items;
  }
}

/** A complete list, however long it is. Searching and ordering need all of it. */
export const useAll = <T>(path: string | null) => useData<T[]>(path, everyPage);

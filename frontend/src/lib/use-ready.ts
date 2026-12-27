"use client";

import { useSyncExternalStore } from "react";

const never = () => () => {};

/**
 * False until the page has started. Before that a browser sends a form by itself: the text is lost and
 * appears in the address bar. So buttons that send a form wait for this.
 */
export const useReady = () => useSyncExternalStore(never, () => true, () => false);

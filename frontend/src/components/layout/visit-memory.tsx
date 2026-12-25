"use client";

import { useEffect } from "react";
import { rememberVisit } from "@/lib/visit";

export function VisitMemory() {
  useEffect(rememberVisit, []);
  return null;
}

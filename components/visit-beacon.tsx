"use client";

import { useEffect } from "react";
import { trackStatEvent } from "@/lib/stats-client";

export function VisitBeacon() {
  useEffect(() => {
    trackStatEvent("visit");
  }, []);

  return null;
}

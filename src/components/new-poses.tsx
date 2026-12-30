"use client";

import { useEffect } from "react";
import { drawNewPoses } from "@/app/actions";

/** Asks for other poses once the page is really open, so that loading it ahead of time never makes pictures. */
export function NewPoses() {
  useEffect(() => {
    // If it doesn't work out, the looks just stay as they are.
    drawNewPoses().catch(() => {});
  }, []);
  return null;
}

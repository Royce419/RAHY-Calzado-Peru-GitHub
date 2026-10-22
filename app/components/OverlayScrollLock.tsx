"use client";

import { useEffect } from "react";
import { watchOverlayScroll } from "../../lib/overlay-scroll-lock";
import "./overlay-scroll-lock.css";

export default function OverlayScrollLock() {
  useEffect(() => watchOverlayScroll(document, window), []);
  return null;
}

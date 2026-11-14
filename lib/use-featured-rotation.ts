"use client";

import {useEffect, useState} from "react";
import {featuredRotationIndex, millisecondsUntilFeaturedRotation} from "./featured-rotation";

export function useFeaturedRotation() {
  const [rotation, setRotation] = useState(0);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const sync = () => {
      clearTimeout(timer);
      const now = Date.now();
      setRotation(featuredRotationIndex(now));
      timer = setTimeout(sync, Math.min(millisecondsUntilFeaturedRotation(now) + 100, 2_147_483_647));
    };
    sync();
    window.addEventListener("focus", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("focus", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);
  return rotation;
}

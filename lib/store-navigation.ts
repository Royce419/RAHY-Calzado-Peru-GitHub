/** Run after React commits the destination and the mobile menu has closed. */
export function scheduleStoreScroll(targetId: "catalogo" | "productos" | "inicio") {
  let frame = window.requestAnimationFrame(() => {
    frame = window.requestAnimationFrame(() => {
      const target = document.getElementById(targetId);
      if (!target) return;
      const header = document.querySelector("#inicio > header");
      const headerBottom = header?.getBoundingClientRect().bottom ?? 0;
      const top = targetId === "inicio" ? 0 : Math.max(
        0, window.scrollY + target.getBoundingClientRect().top - headerBottom - 12,
      );
      // Reveal the destination even if its entrance observer has not run yet.
      target.querySelectorAll(".revealOnScroll").forEach(element => element.classList.add("isVisible"));
      window.scrollTo({
        top, left: 0,
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
      });
    });
  });
  return () => window.cancelAnimationFrame(frame);
}

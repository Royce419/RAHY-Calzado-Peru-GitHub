/** One document-wide lock, retained until the last overlay closes. */
export function watchOverlayScroll(document: Document, view: Window) {
  // Navigation menus are disclosures, not modal overlays. Locking the body for
  // them makes the visible storefront feel frozen on touch devices.
  const selector = 'dialog[open], [aria-modal="true"], .cart.show';
  let restore: (() => void) | undefined;

  const update = () => {
    const open = Boolean(document.querySelector(selector));
    if (open && !restore) {
      const { scrollX, scrollY } = view;
      const body = document.body;
      const properties = ["position", "top", "left", "right", "overflow"];
      const previous = properties.map(name => [name, body.style.getPropertyValue(name), body.style.getPropertyPriority(name)]);
      body.style.setProperty("position", "fixed", "important");
      body.style.setProperty("top", `${-scrollY}px`, "important");
      body.style.setProperty("left", `${-scrollX}px`, "important");
      body.style.setProperty("right", "0", "important");
      body.style.setProperty("overflow", "hidden", "important");
      document.documentElement.setAttribute("data-overlay-scroll-locked", "");
      restore = () => {
        for (const [name, value, priority] of previous) {
          if (value) body.style.setProperty(name, value, priority);
          else body.style.removeProperty(name);
        }
        // An explicit instant scroll also overrides the site's smooth scrolling.
        view.scrollTo({ left: scrollX, top: scrollY, behavior: "instant" });
        document.documentElement.removeAttribute("data-overlay-scroll-locked");
      };
    } else if (!open && restore) {
      restore();
      restore = undefined;
    }
  };
  const observer = new MutationObserver(update);
  observer.observe(document.body, {
    subtree: true, childList: true, attributes: true,
    attributeFilter: ["open", "aria-modal", "class"],
  });
  update();
  return () => { observer.disconnect(); restore?.(); };
}

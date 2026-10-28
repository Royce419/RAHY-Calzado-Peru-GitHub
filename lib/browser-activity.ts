/** Automatic network refreshes stop on hidden or unattended tabs. */
export function watchBrowserActivity(onResume: () => void, idleMs = 120_000, sectionId?: string) {
  let lastActivity = Date.now();
  const section = sectionId ? document.getElementById(sectionId) : null;
  let inView = !section || typeof IntersectionObserver === 'undefined';
  const isActive = () => inView && document.visibilityState === 'visible' && Date.now() - lastActivity < idleMs;
  const observer = section && typeof IntersectionObserver !== 'undefined' ? new IntersectionObserver(entries => {
    const wasVisible = inView;
    inView = entries.some(entry => entry.isIntersecting);
    if (!wasVisible && isActive()) onResume();
  }) : null;
  if (section) observer?.observe(section);
  const interact = () => {
    const wasIdle = !isActive();
    lastActivity = Date.now();
    if (wasIdle && isActive()) onResume();
  };
  const visible = () => { if (document.visibilityState === 'visible') interact(); };
  const events = ['pointerdown', 'keydown', 'scroll', 'touchstart'];
  events.forEach(event => window.addEventListener(event, interact, {passive: true, capture: true}));
  document.addEventListener('visibilitychange', visible);
  return {isActive, dispose() {
    observer?.disconnect();
    events.forEach(event => window.removeEventListener(event, interact, true));
    document.removeEventListener('visibilitychange', visible);
  }};
}

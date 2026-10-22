/** Automatic network refreshes stop on hidden or unattended tabs. */
export function watchBrowserActivity(onResume: () => void, idleMs = 120_000) {
  let lastActivity = Date.now();
  const isActive = () => document.visibilityState === 'visible' && Date.now() - lastActivity < idleMs;
  const interact = () => {
    const wasIdle = !isActive();
    lastActivity = Date.now();
    if (wasIdle && document.visibilityState === 'visible') onResume();
  };
  const visible = () => { if (document.visibilityState === 'visible') interact(); };
  const events = ['pointerdown', 'keydown', 'scroll', 'touchstart'];
  events.forEach(event => window.addEventListener(event, interact, {passive: true, capture: true}));
  document.addEventListener('visibilitychange', visible);
  return {isActive, dispose() {
    events.forEach(event => window.removeEventListener(event, interact, true));
    document.removeEventListener('visibilitychange', visible);
  }};
}

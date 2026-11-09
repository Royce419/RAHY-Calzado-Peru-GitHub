/** Coordinates independent read requests; only the latest one may update its view. */
export function createLatestRequestGroup(timeoutMs: number) {
  let active: AbortController | null = null;

  return {
    start() {
      active?.abort();
      const controller = new AbortController();
      active = controller;
      return {
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(timeoutMs)]),
        // A timeout must still reach the view's error/finally handlers. Only
        // replacement or disposal makes a response obsolete.
        isCurrent: () => active === controller && !controller.signal.aborted,
      };
    },
    cancel() {
      active?.abort();
      active = null;
    },
  };
}

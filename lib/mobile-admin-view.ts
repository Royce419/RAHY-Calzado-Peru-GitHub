/** Decide whether the compact orders workspace is the best default for this request. */
export function prefersMobileAdminView(userAgent: string | null, requestedView = "", mobileHint: string | null = null) {
  if (requestedView === "completa") return false;
  if (requestedView === "movil") return true;
  if (mobileHint === "?1") return true;
  return /Android.+Mobile|iPhone|iPod|IEMobile|Opera Mini|Mobile Safari/i.test(userAgent || "");
}

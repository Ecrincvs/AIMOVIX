const KEY = "aimovix_kaynak";

/** Ziyaretin kaynağını sekme boyunca saklar: önce bağlantıdaki ?kaynak=, yoksa gelinen site. */
export function captureSource() {
  try {
    const tag = new URLSearchParams(location.search).get("kaynak")?.toLowerCase();
    if (tag && /^[a-z0-9.-]{1,40}$/.test(tag)) return sessionStorage.setItem(KEY, tag);
    if (sessionStorage.getItem(KEY)) return;
    const host = document.referrer ? new URL(document.referrer).hostname.replace(/^www\./, "") : "";
    sessionStorage.setItem(KEY, host && host !== location.hostname ? host.slice(0, 40) : "dogrudan");
  } catch { /* depolama kapalıysa kaynak ölçülmez */ }
}
export const visitSource = () => {
  try { captureSource(); return sessionStorage.getItem(KEY) ?? "dogrudan"; } catch { return "dogrudan"; }
};

// The only place that registers the offline service worker. It never registers in
// development, inside an iframe or on Lovable preview addresses, where a stale
// worker could keep serving old code.
const SW_URL = "/sw.js";

function isPreviewHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  const lovableHosted = [".lovable.app", ".gpt-eng.com", ".gptengineer.run"].some((suffix) =>
    host.endsWith(suffix),
  );
  const label = host.split(".")[0] ?? "";
  if (lovableHosted && /^(?:id-preview|preview)(?:-[a-z0-9]+)?--.+$/.test(label)) return true;
  if (lovableHosted && /^project--[a-z0-9-]+-dev$/.test(label)) return true;
  return ["lovableproject.com", "lovableproject-dev.com", "beta.lovable.dev"].some(
    (domain) => host === domain || host.endsWith(`.${domain}`),
  );
}

function inIframe(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

async function unregisterAppWorkers(): Promise<void> {
  const registrations = await navigator.serviceWorker.getRegistrations();
  await Promise.all(
    registrations
      .filter((registration) => {
        const url =
          registration.active?.scriptURL ??
          registration.waiting?.scriptURL ??
          registration.installing?.scriptURL ??
          "";
        return url.endsWith(SW_URL);
      })
      .map((registration) => registration.unregister()),
  );
}

export type OfflineState = "unsupported" | "disabled" | "registered" | "failed";

export async function registerOfflineSupport(): Promise<OfflineState> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return "unsupported";
  const refused =
    !import.meta.env.PROD ||
    inIframe() ||
    isPreviewHost(window.location.hostname) ||
    new URLSearchParams(window.location.search).get("sw") === "off";
  if (refused) {
    await unregisterAppWorkers().catch(() => undefined);
    return "disabled";
  }
  try {
    const registration = await navigator.serviceWorker.register(SW_URL, { scope: "/" });
    // Pages are cached only once the worker controls them: store the home screen and
    // the page opened right now so the app can start without a connection.
    try {
      const cache = await caches.open(`workbox-runtime-${registration.scope}`);
      for (const path of new Set(["/", window.location.pathname])) {
        if (!(await cache.match(path))) await cache.add(path);
      }
    } catch {
      // Best effort: the next visit will cache it.
    }
    return "registered";
  } catch (error) {
    console.error("[offline]", error);
    return "failed";
  }
}
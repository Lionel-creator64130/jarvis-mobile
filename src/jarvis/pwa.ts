// Offline caching is temporarily disabled while stabilizing navigation on mobile browsers.
// Unregister the previous app worker so an old cached bundle cannot keep running.
const SW_URL = "/sw.js";

export async function registerOfflineSupport(): Promise<"unsupported" | "disabled"> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return "unsupported";
  try {
    const registrations = await navigator.serviceWorker.getRegistrations();
    await Promise.all(
      registrations
        .filter((registration) => {
          const script =
            registration.active?.scriptURL ??
            registration.waiting?.scriptURL ??
            registration.installing?.scriptURL ??
            "";
          return script.endsWith(SW_URL);
        })
        .map((registration) => registration.unregister()),
    );
  } catch (error) {
    console.error("[offline-worker-cleanup]", error);
  }
  return "disabled";
}

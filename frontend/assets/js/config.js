/* Runtime configuration.
 *
 * The old frontend hard-coded http://127.0.0.1:5000 in three separate files,
 * which made the app impossible to deploy. Override at build/deploy time by
 * setting window.__CARESPHERE_API__ before this script loads, or via a
 * <meta name="caresphere-api" content="..."> tag.
 */

function resolveApiOrigin() {
  if (typeof window === "undefined" || !window.location) {
    return "http://127.0.0.1:5000";
  }

  const metaOrigin = document.querySelector('meta[name="caresphere-api"]')?.getAttribute("content");

  const configured = window.__CARESPHERE_API__ || metaOrigin || "http://127.0.0.1:5000";

  try {
    const apiUrl = new URL(configured, window.location.href);
    const currentHost = window.location.hostname;
    const isLoopback = (host) =>
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "0.0.0.0" ||
      host === "::1" ||
      host === "[::1]";

    // When both frontend and API are local:
    // If browsing on localhost, use localhost:5000.
    // If browsing on 127.0.0.1 or 0.0.0.0, use 127.0.0.1:5000 (browsers block direct fetches to 0.0.0.0).
    if (isLoopback(currentHost) && isLoopback(apiUrl.hostname)) {
      apiUrl.hostname = currentHost === "localhost" ? "localhost" : "127.0.0.1";
      return apiUrl.origin;
    }
    return apiUrl.origin;
  } catch {
    return configured;
  }
}

export const API_ORIGIN = resolveApiOrigin();

export const API_BASE_URL = `${API_ORIGIN}/api`;

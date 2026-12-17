// Signing in with Google leaves the page, so what was asked waits in this tab.
const KEY = 'chumoku_connect', GOOD_MS = 15 * 60_000;
export const keepConnect = () => { try { sessionStorage.setItem(KEY, JSON.stringify([Date.now(), window.location.search])); } catch { /* private mode */ } };
export function waitingConnect(): string | null {
  try {
    const [at, search] = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') ?? [0, ''];
    sessionStorage.removeItem(KEY);
    return Date.now() - at < GOOD_MS ? `/connect${search}` : null;
  } catch { return null; }
}

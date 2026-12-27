const PLATFORM_API_URL = process.env.PLATFORM_API_INTERNAL_URL || "http://localhost:5000";

export async function fetchPlatformJson<T>(path: string, fallback: T): Promise<{ data: T; live: boolean }> {
  try {
    const res = await fetch(`${PLATFORM_API_URL}${path}`, {
      cache: "no-store",
      signal: AbortSignal.timeout(1500),
    });
    if (!res.ok) {
      return { data: fallback, live: false };
    }
    const json = (await res.json()) as T;
    return { data: json, live: true };
  } catch {
    return { data: fallback, live: false };
  }
}

import { mergeLastKnownWindows } from "./sidebar-usage.ts";
import type { UsageSnapshot } from "./usage.ts";

const CACHE_KEY = "bb:usage-tracker-plus:sidebar:last-known";

export function mergeSnapshot(
  current: UsageSnapshot,
  previous: UsageSnapshot | null,
): UsageSnapshot {
  return {
    ...current,
    providers: current.providers.map((provider) =>
      mergeLastKnownWindows(
        provider,
        previous?.providers.find((candidate) => candidate.id === provider.id),
      ),
    ),
  };
}

export function invalidateAntigravityReading(
  snapshot: UsageSnapshot,
  message: string,
): UsageSnapshot {
  return {
    ...snapshot,
    providers: snapshot.providers.map((provider) =>
      provider.id === "antigravity" && provider.status === "ok"
        ? mergeLastKnownWindows(
            { ...provider, status: "error", message },
            undefined,
          )
        : provider,
    ),
  };
}

function cacheableSnapshot(snapshot: UsageSnapshot): UsageSnapshot {
  return {
    ...snapshot,
    providers: snapshot.providers.flatMap((provider) => {
      if (provider?.id !== "antigravity") return [provider];
      if (provider.status === "ok") return [];
      return [mergeLastKnownWindows(provider, undefined)];
    }),
  };
}

export function readCachedSnapshot(): UsageSnapshot | null {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(CACHE_KEY) ?? "null");
    if (
      value === null ||
      typeof value !== "object" ||
      !("providers" in value) ||
      !Array.isArray(value.providers)
    ) {
      return null;
    }
    return cacheableSnapshot(value as UsageSnapshot);
  } catch {
    return null;
  }
}

export function cacheSnapshot(snapshot: UsageSnapshot): void {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(cacheableSnapshot(snapshot)));
  } catch {
    return;
  }
}

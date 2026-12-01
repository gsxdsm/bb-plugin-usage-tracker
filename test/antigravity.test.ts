import assert from "node:assert/strict";
import test from "node:test";
import { enabledSidebarProviderIds } from "../lib/preferences.ts";
import {
  cacheSnapshot,
  invalidateAntigravityReading,
  mergeSnapshot,
  readCachedSnapshot,
} from "../lib/sidebar-snapshot.ts";
import {
  averageProviderUsage,
  itemsForUsageOverview,
  itemsWithUsageData,
  selectSidebarUsagePrimary,
  sidebarUsageDetailRows,
  sidebarUsagePrimaryReading,
  sidebarUsagePrimarySummary,
} from "../lib/sidebar-usage.ts";
import {
  normalizeUsage,
  type ProviderId,
  type RawHealthyProviderUsage,
  type UsageSnapshot,
} from "../lib/usage.ts";

const antigravityHost = { id: null, name: null };
const activeAntigravity: RawHealthyProviderUsage = {
  status: "ok",
  accountEmail: null,
  planLabel: null,
  windows: [
    { label: "Weekly", kind: "weekly", usedPercent: 39, resetsAt: null },
    { label: "5-hour", kind: "five-hour", usedPercent: 58, resetsAt: null },
    { label: "Gemini Weekly", kind: "weekly", usedPercent: 14, resetsAt: null },
  ],
};

function findProvider(snapshot: UsageSnapshot | null, id: ProviderId) {
  const provider = snapshot?.providers.find((item) => item.id === id);
  assert.ok(provider, id);
  return provider;
}

test("adds Antigravity without removing the v0.1.6 providers", () => {
  assert.deepEqual(
    enabledSidebarProviderIds({
      enableClaudeCode: true,
      enableCodex: true,
      enableCursor: true,
      enableGrok: true,
      enableOpenCode: true,
      enableAntigravity: true,
    }),
    ["claudeCode", "codex", "cursor", "grok", "openCode", "antigravity"],
  );
});

test("reads Antigravity from the built-in provider windows", () => {
  const provider = normalizeUsage(
    {
      "acp-antigravity": activeAntigravity,
    },
    antigravityHost,
  ).providers.find((item) => item.id === "antigravity");

  assert.ok(provider);
  assert.equal(provider.status, "ok");
  assert.equal(sidebarUsagePrimarySummary(provider, "Five-hour"), "58%");
  assert.equal(sidebarUsagePrimarySummary(provider, "Weekly"), "39%");
  assert.deepEqual(sidebarUsageDetailRows(provider).map((row) => row.label), [
    "Weekly",
    "5-hour",
    "Gemini Weekly",
  ]);
});

test("shows an Antigravity error when bb did not report it", () => {
  const provider = normalizeUsage({}, antigravityHost).providers.find(
    (item) => item.id === "antigravity",
  );
  assert.ok(provider);
  assert.equal(provider.status, "error");
  assert.equal(provider.windows.length, 0);
  assert.match(provider.message ?? "", /not reported/);
});

test("clears Antigravity usage from the popup, average, and restored cache after an error", (t) => {
  const message =
    "Antigravity usage appears while a Google Antigravity thread is running in bb.";
  const cacheKey = "bb:usage-tracker:sidebar:last-known";
  const storage = new Map<string, string>();
  t.mock.getter(globalThis, "localStorage", () => ({
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
  }));

  const first = normalizeUsage(
    {
      "acp-antigravity": activeAntigravity,
      codex: {
        status: "ok",
        accountEmail: null,
        planLabel: null,
        windows: [{ label: "Weekly", usedPercent: 25, resetsAt: null }],
      },
    },
    antigravityHost,
  );
  const previous = mergeSnapshot(first, null);
  const live = findProvider(previous, "antigravity");
  assert.equal(sidebarUsagePrimarySummary(live, "Weekly"), "39%");
  cacheSnapshot(previous);
  const cachedSuccess = storage.get(cacheKey);
  assert.ok(cachedSuccess);
  assert.doesNotMatch(cachedSuccess, /"id":"antigravity"/u);

  const current = normalizeUsage(
    { "acp-antigravity": { status: "error", message } },
    antigravityHost,
  );
  const merged = mergeSnapshot(current, previous);
  cacheSnapshot(merged);
  const restored = readCachedSnapshot();

  const legacy = {
    ...merged,
    providers: merged.providers.map((provider) =>
      provider.id === "antigravity"
        ? { ...provider, windows: live.windows }
        : provider,
    ),
  };
  storage.set(cacheKey, JSON.stringify(legacy));

  for (const [snapshot, fresh] of [
    [merged, current],
    [restored, null],
    [readCachedSnapshot(), null],
  ] as const) {
    const provider = findProvider(snapshot, "antigravity");
    const selection = selectSidebarUsagePrimary(
      fresh?.providers.find((item) => item.id === "antigravity"),
      provider,
      "Weekly",
    );
    assert.equal(provider.status, "error");
    assert.equal(provider.message, message);
    assert.deepEqual(provider.windows, []);
    assert.deepEqual(sidebarUsageDetailRows(provider), []);
    assert.equal(sidebarUsagePrimaryReading(provider, selection), "—%");

    const otherItems = (["codex", "grok"] as const).map((id) => {
      const other = findProvider(snapshot, id);
      return {
        provider: other,
        selection: selectSidebarUsagePrimary(undefined, other, "Weekly"),
      };
    });
    const items = [
      { provider, selection },
      ...otherItems,
    ];
    assert.deepEqual(averageProviderUsage(items), {
      percent: 25,
      count: 1,
      names: ["Codex"],
    });
    assert.deepEqual(
      itemsWithUsageData(items).map(({ provider }) => provider.id),
      ["antigravity", "codex"],
    );
    assert.deepEqual(
      itemsForUsageOverview(items).map(({ provider }) => provider.id),
      ["antigravity", "codex"],
    );
  }
});

test("clears an active Antigravity reading when the entire usage request fails", () => {
  const message = "Usage is unavailable.";
  const previous = normalizeUsage(
    { "acp-antigravity": activeAntigravity },
    antigravityHost,
  );
  const current = invalidateAntigravityReading(previous, message);
  const unavailable = findProvider(current, "antigravity");
  const selection = selectSidebarUsagePrimary(
    unavailable,
    findProvider(previous, "antigravity"),
    "Weekly",
  );
  assert.equal(unavailable.message, message);
  assert.deepEqual(sidebarUsageDetailRows(unavailable), []);
  assert.equal(sidebarUsagePrimaryReading(unavailable, selection), "—%");
});

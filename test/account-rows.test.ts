import assert from "node:assert/strict";
import test from "node:test";
import { accountUsageRows, averageProviderUsage, unavailableProviderCount, type SidebarUsageOverviewItem } from "../lib/sidebar-usage.ts";
import type { ProviderUsage, UsageWindow } from "../lib/usage.ts";

const weekly = (usedPercent: number): UsageWindow => ({
  label: "Weekly limit",
  usedPercent,
  barPercent: usedPercent,
  resetsAt: null,
  cost: null,
});

const provider: ProviderUsage = {
  id: "claudeCode",
  name: "Claude Code",
  status: "ok",
  accountEmail: null,
  planLabel: null,
  message: null,
  windows: [],
};

test("keeps a provider with at most one account as a single row", () => {
  assert.deepEqual(accountUsageRows(provider), [provider]);
});

test("expands each account into its own row with its own windows", () => {
  const rows = accountUsageRows({
    ...provider,
    accounts: [
      {
        id: "a",
        label: "Mac",
        status: "ok",
        accountEmail: "a@example.com",
        planLabel: "Max",
        message: null,
        observedAt: null,
        windows: [weekly(10)],
      },
      {
        id: "b",
        label: "NUC",
        status: "ok",
        accountEmail: null,
        planLabel: "Pro",
        message: null,
        observedAt: null,
        windows: [weekly(70)],
      },
    ],
  });
  assert.deepEqual(
    rows.map((row) => [row.name, row.windows[0]?.usedPercent]),
    [
      ["Claude Code · a@example.com", 10],
      ["Claude Code · NUC", 70],
    ],
  );
  assert.equal(rows[0]?.accounts, undefined);
});

test("excludes missing readings from the average without counting them as zero", () => {
  const withData: SidebarUsageOverviewItem = {
    provider,
    selection: { window: weekly(10), actualKind: "Weekly", fallback: "none" },
  };
  const noData: SidebarUsageOverviewItem = {
    provider,
    selection: { window: null, actualKind: null, fallback: "unavailable" },
  };
  assert.equal(averageProviderUsage([withData, noData]).percent, 10);
  assert.equal(averageProviderUsage([noData]).percent, null);
});

test("counts missing providers once across pooled rows and recognizes balances", () => {
  const missing: SidebarUsageOverviewItem = {
    provider,
    selection: { window: null, actualKind: null, fallback: "unavailable" },
  };
  const balance: SidebarUsageOverviewItem = {
    ...missing,
    provider: {
      ...provider,
      id: "deepSeek",
      balance: { currency: "USD", total: 5, granted: 0, toppedUp: 5, available: true, budget: null, usedPercent: null },
    },
  };
  const active: SidebarUsageOverviewItem = {
    provider: { ...provider, name: "Claude Code · Mac" },
    selection: { window: weekly(10), actualKind: "Weekly", fallback: "none" },
  };
  assert.equal(unavailableProviderCount([missing, missing, balance]), 1);
  assert.equal(unavailableProviderCount([active, missing, balance]), 0);
});

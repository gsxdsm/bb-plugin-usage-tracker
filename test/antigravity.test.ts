import assert from "node:assert/strict";
import test from "node:test";
import { enabledSidebarProviderIds } from "../lib/preferences.ts";
import {
  sidebarUsageDetailRows,
  sidebarUsagePrimarySummary,
} from "../lib/sidebar-usage.ts";
import { normalizeUsage } from "../lib/usage.ts";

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
      "acp-antigravity": {
        status: "ok",
        accountEmail: null,
        planLabel: null,
        windows: [
          { label: "Weekly", kind: "weekly", usedPercent: 39, resetsAt: null },
          { label: "5-hour", kind: "five-hour", usedPercent: 58, resetsAt: null },
          { label: "Gemini Weekly", kind: "weekly", usedPercent: 14, resetsAt: null },
        ],
      },
    },
    { id: null, name: null },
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

test("omits Antigravity from the wire snapshot when bb did not report it", () => {
  const provider = normalizeUsage({}, { id: null, name: null }).providers.find(
    (item) => item.id === "antigravity",
  );
  assert.ok(provider);
  assert.equal(provider.status, "error");
  assert.equal(provider.windows.length, 0);
  assert.match(provider.message ?? "", /not reported/);
});

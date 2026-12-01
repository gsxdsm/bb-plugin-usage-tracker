import assert from "node:assert/strict";
import test from "node:test";
import { usageRpcContract } from "../server.ts";

const input = usageRpcContract.getUsage.input;

test("getUsage accepts only a null input", () => {
  assert.equal(input.safeParse(null).success, true);
  for (const value of [
    { threadId: "thr_example" },
    { threadId: null },
    {},
    "thr_example",
    undefined,
  ]) {
    assert.equal(input.safeParse(value).success, false, JSON.stringify(value));
  }
});

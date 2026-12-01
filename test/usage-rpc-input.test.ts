import assert from "node:assert/strict";
import test from "node:test";
import { usageRpcContract } from "../server.ts";

const input = usageRpcContract.getUsage.input;

test("getUsage accepts a null input and the previous thread id object", () => {
  assert.equal(input.safeParse(null).success, true);
  assert.equal(input.safeParse({ threadId: "thr_example" }).success, true);
  assert.equal(input.safeParse({ threadId: null }).success, true);
  assert.equal(input.safeParse({}).success, false);
  assert.equal(input.safeParse({ threadId: "thr_example", extra: true }).success, false);
});

import assert from "node:assert/strict";
import test from "node:test";
import { allowedOrigin, isCoachPayload } from "./validation.mjs";

test("coaching requests accept only local browser origins", () => {
  assert.equal(allowedOrigin(undefined), true);
  assert.equal(allowedOrigin("http://localhost:5173"), true);
  assert.equal(allowedOrigin("http://127.0.0.1:4173"), true);
  assert.equal(allowedOrigin("https://example.com"), false);
  assert.equal(allowedOrigin("http://localhost.attacker.test"), false);
});

test("coaching payload requires both positions, engine facts, and preferences", () => {
  assert.equal(isCoachPayload({ fenBefore: "before", fenAfter: "after", moveSan: "e4", engine: {}, preferences: {} }), true);
  assert.equal(isCoachPayload({ fenBefore: "before", fenAfter: "after", moveSan: "e4", engine: {}, preferences: null }), false);
  assert.equal(isCoachPayload(null), false);
  assert.equal(isCoachPayload({ fenBefore: 5 }), false);
});

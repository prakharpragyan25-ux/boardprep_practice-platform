// Checks of the admin key logic with a made-up key. Run from backend/: node --experimental-strip-types tests/adminKey.test.mts
import assert from "node:assert/strict";
const A = await import("../src/config/adminKey.ts");

process.env.ADMIN_ACCESS_KEY = "test-key-0123456789-abcdef";
let n = 0;
const t = (name: string, fn: () => void) => { fn(); n++; console.log("  ok  " + name); };

t("configured with a long key", () => assert.equal(A.adminKeyConfigured(), true));
t("right key accepted", () => assert.equal(A.checkAdminKey("test-key-0123456789-abcdef"), true));
t("right key with spaces around accepted", () => assert.equal(A.checkAdminKey("  test-key-0123456789-abcdef "), true));
t("wrong key rejected", () => assert.equal(A.checkAdminKey("test-key-0123456789-abcdeX"), false));
t("009 rejected", () => assert.equal(A.checkAdminKey("009"), false));
t("non-string rejected", () => assert.equal(A.checkAdminKey(undefined), false));

const { token } = A.signAdminToken();
t("fresh token valid", () => assert.equal(A.verifyAdminToken(token), true));
t("token in a cookie header valid", () => assert.equal(A.hasAdminSession(`a=1; ${A.ADMIN_COOKIE}=${encodeURIComponent(token)}; b=2`), true));
t("tampered token rejected", () => assert.equal(A.verifyAdminToken(token.slice(0, -2) + "00"), false));
t("changed expiry rejected", () => assert.equal(A.verifyAdminToken("9999999999999." + token.split(".")[1]), false));
t("expired token rejected", () => assert.equal(A.verifyAdminToken(token, Date.now() + 9 * 3600 * 1000), false));
t("empty and garbage rejected", () => { assert.equal(A.verifyAdminToken(""), false); assert.equal(A.verifyAdminToken("abc"), false); assert.equal(A.verifyAdminToken("1.zz"), false); });

t("lock after 5 wrong tries", () => {
  const ip = "1.2.3.4";
  for (let i = 0; i < 4; i++) { assert.equal(A.adminAttemptAllowed(ip), true); A.recordAdminFailure(ip); }
  A.recordAdminFailure(ip);
  assert.equal(A.adminAttemptAllowed(ip), false);
  assert.equal(A.adminAttemptAllowed("9.9.9.9"), true);
  assert.equal(A.adminAttemptAllowed(ip, Date.now() + 16 * 60 * 1000), true);
  A.clearAdminFailures(ip);
  assert.equal(A.adminAttemptAllowed(ip), true);
});

process.env.ADMIN_ACCESS_KEY = "short";
t("short key switches the feature off", () => { assert.equal(A.adminKeyConfigured(), false); assert.equal(A.checkAdminKey("short"), false); assert.equal(A.verifyAdminToken(token), false); });
delete process.env.ADMIN_ACCESS_KEY;
t("no key switches the feature off", () => assert.equal(A.checkAdminKey("anything-long-enough-here"), false));
console.log(`\n${n} checks passed`);

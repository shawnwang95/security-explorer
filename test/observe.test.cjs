const { test } = require("node:test");
const assert = require("node:assert/strict");
globalThis.crypto ??= require("node:crypto").webcrypto;
const inspect = require("../docs/learn/observe.js");
const sample = require("../docs/learn/token-response.json");
const pub = require("../docs/learn/demo-public-key.json");

test("the local demonstration uses only a public key and an expired, signed sample", async () => {
  assert.equal(pub.d, undefined);
  assert.equal(pub.alg, "ES256");
  assert.equal(sample.expires_in,0);
  const result = await inspect(sample,pub);
  assert.equal(result.signature,true);
  assert.equal(result.expired,true);
  assert.ok(result.claims.iat<result.claims.exp);
  assert.equal(new URL(result.claims.iss).hostname,"issuer.invalid");
  assert.equal(new URL(result.claims.aud).hostname,"client.invalid");
});

test("a changed fixture signature does not pass verification",async () => {
  const [header,payload,signature] = sample.id_token.split(".");
  const changed = (signature.startsWith("a") ? "b" : "a") + signature.slice(1);
  const result = await inspect({...sample,id_token:[header,payload,changed].join(".")},pub);
  assert.equal(result.signature,false);
});

test("an unavailable public key is not reported as a success", async () => {
  const result = await inspect(sample,null);
  assert.equal(result.signature,null);
  assert.equal(result.expired,true);
});

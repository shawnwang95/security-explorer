const {test}=require("node:test");
const assert=require("node:assert/strict");
globalThis.crypto ??= require("node:crypto").webcrypto;
const {original,changed,challenge,s256,outcome,prefixBytes,prefixGroups}=require("../docs/learn/pkce.js");

test("The worked S256 example regroups the original digest into 5TXD",()=>{
  const digest=require("node:crypto").createHash("sha256").update(original,"ascii").digest();
  assert.equal(digest.length,32);
  assert.equal(digest.toString("base64url"),challenge);
  assert.equal(challenge.length,43);
  assert.deepEqual(prefixBytes,Array.from(digest.subarray(0,3),n=>n.toString(2).padStart(8,"0")));
  assert.deepEqual(prefixGroups.map(g=>g.bits),["111001","010011","010111","000011"]);
  assert.equal(prefixGroups.map(g=>g.bits).join(""),prefixBytes.join(""));
  assert.deepEqual(prefixGroups.map(g=>g.index),[32+16+8+1,19,23,3]);
  assert.equal(prefixGroups.map(g=>g.char).join(""),challenge.slice(0,4));
  assert.equal(challenge.slice(0,4),"5TXD");
});

test("PKCE S256 matches the RFC 7636 Appendix B vector",async ()=>{
  const value=await s256("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk");
  assert.equal(value,"E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM");
});

test("Changing one character of the submitted verifier breaks the binding",async ()=>{
  assert.match(original,/^[A-Za-z0-9._~-]{43,128}$/);
  assert.equal(await s256(original),challenge);
  assert.match(challenge,/^[A-Za-z0-9_-]{43}$/);
  assert.equal(original.slice(0,-1),changed.slice(0,-1));
  assert.equal(await s256(changed),"AUAuvG3nhPXCZ51fyOSgW-7R7yNT0rrMY8sEWcYRtM0");
  assert.notEqual(await s256(changed),challenge);
});

test("PKCE blocks both missing and wrong verifiers while the original client succeeds",()=>{
  const callers=["holder","client","other"];
  assert.deepEqual(callers.map(c=>outcome(false,c)),["exposed","issued","exposed"]);
  assert.deepEqual(callers.map(c=>outcome(true,c)),["missing","issued","mismatch"]);
});

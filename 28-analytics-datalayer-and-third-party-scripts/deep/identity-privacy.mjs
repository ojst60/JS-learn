// README §17: why a SHA-256 of an email or phone number is pseudonymous, not anonymous, and what a keyed hash changes.
// Run: node deep/identity-privacy.mjs   (from the topic folder)
import { createHash, createHmac, randomBytes } from "node:crypto";
import { sha256Hex } from "../src/identity.js";

const out = (...a) => console.log(...a);
const sha = (s) => createHash("sha256").update(s).digest("hex");

out("--- §17 part 1: hashing speed: how fast can someone guess? ---");
{
  const sink = [];
  const n = 300_000;
  const t0 = performance.now();
  for (let i = 0; i < n; i++) sink.push(sha(`07${String(i).padStart(9, "0")}`));   // 07 + 9 digits, the UK mobile format
  const perSecond = Math.round(n / ((performance.now() - t0) / 1000));
  out(`Node SHA-256 on one CPU core: about ${perSecond.toLocaleString("en-GB")} hashes per second (${sink.length} kept)`);
  const ukMobiles = 1e9;                                       // 07 + 9 digits
  out(`every UK mobile number (07 + 9 digits = ${ukMobiles.toLocaleString("en-GB")} values): ${(ukMobiles / perSecond / 60).toFixed(0)} minutes on ONE CPU core (GPUs and many cores are far faster)`);
}

out("\n--- §17 part 2: reversing a hashed email with a guess list ---");
{
  const first = ["ada", "alan", "grace", "linus", "margaret", "tim", "barbara", "dennis", "ken", "radia", "john", "sarah", "james", "emma", "olivia", "noah"];
  const last = ["lovelace", "turing", "hopper", "torvalds", "hamilton", "berners-lee", "liskov", "ritchie", "thompson", "perlman", "smith", "jones", "taylor", "brown", "williams", "wilson"];
  const domains = ["gmail.com", "hotmail.co.uk", "outlook.com", "yahoo.co.uk", "icloud.com", "example.com"];
  const patterns = [(f, l) => `${f}.${l}`, (f, l) => `${f}${l}`, (f, l) => `${f[0]}${l}`, (f, l) => `${f}_${l}`, (f, l) => `${f}.${l}1`];
  const victimHash = await sha256Hex("  Grace.Hopper@Outlook.com ");      // what the event carried (the app normalises first)
  const t0 = performance.now();
  let tried = 0, found = null;
  outer: for (const f of first) for (const l of last) for (const p of patterns) for (const d of domains) {
    const guess = `${p(f, l)}@${d}`;
    tried++;
    if (sha(guess) === victimHash) { found = guess; break outer; }
  }
  out(`event field hashedEmail = ${victimHash.slice(0, 16)}… → recovered "${found}" after ${tried.toLocaleString("en-GB")} guesses in ${(performance.now() - t0).toFixed(1)} ms`);
  out("→ normalisation (trim, lowercase) makes hashes joinable across systems, and equally joinable for an attacker. Real guess lists are");
  out("  breached email dumps with hundreds of millions of addresses: a plain hash of an identifier is still personal data.");
}

out("\n--- §17 part 3: a keyed hash (HMAC with a secret pepper) ---");
{
  const pepper = randomBytes(32);                                 // lives in a secret store, never in the browser bundle
  const hmac = (s) => createHmac("sha256", pepper).update(s.trim().toLowerCase()).digest("hex");
  const victim = hmac("grace.hopper@outlook.com");
  const guess = "grace.hopper@outlook.com";
  out(`attacker without the key: sha256(guess) === hmac value? ${sha(guess) === victim}`);
  out(`same key, same input → same value (still joinable inside your systems): ${hmac(" Grace.Hopper@OUTLOOK.com") === victim}`);
  out("→ HMAC only helps where the key cannot be read: compute it SERVER-SIDE (your identity service or collector). A pepper shipped in");
  out("  client JavaScript is public, and the hash is then exactly as guessable as before. Vendors that require plain SHA-256 of an email");
  out("  for matching (ad platforms) get exactly what part 2 recovered: treat that as sharing personal data, with consent.");
}

// Signing codes: a per-person secret in an authenticator app, a six-digit code every 30 seconds (RFC 6238), the
// method Comala Cloud's e-signature uses. Forge apps never see Atlassian passwords, so password re-entry is not offered.
// Pure: the HMAC-SHA1 is passed in (node crypto on the server, Web Crypto in the demo) and may be async.
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export const STEP_SECONDS = 30;

export function base32Encode(bytes) {
  let bits = 0, value = 0, out = '';
  for (const b of bytes) { value = (value << 8) | b; bits += 8; while (bits >= 5) { out += ALPHABET[(value >>> (bits - 5)) & 31]; bits -= 5; } }
  if (bits > 0) out += ALPHABET[(value << (5 - bits)) & 31];
  return out;
}
export function base32Decode(text) {
  const clean = String(text).toUpperCase().replace(/[\s=]/g, '');
  const out = []; let bits = 0, value = 0;
  for (const ch of clean) {
    const i = ALPHABET.indexOf(ch);
    if (i < 0) throw new Error('Not a base32 secret.');
    value = (value << 5) | i; bits += 5;
    if (bits >= 8) { out.push((value >>> (bits - 8)) & 255); bits -= 8; }
  }
  return new Uint8Array(out);
}
// RFC 4226: the counter as 8 big-endian bytes, HMAC-SHA1, dynamic truncation.
export async function hotp(key, counter, hmac, digits = 6) {
  const msg = new Uint8Array(8);
  let c = BigInt(counter);
  for (let i = 7; i >= 0; i--) { msg[i] = Number(c & 255n); c >>= 8n; }
  const h = await hmac(key, msg);
  const o = h[h.length - 1] & 15;
  const bin = ((h[o] & 127) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3];
  return String(bin % 10 ** digits).padStart(digits, '0');
}
export const stepAt = (now) => Math.floor(now / 1000 / STEP_SECONDS);
export const totp = (secret, now, hmac, digits = 6) => hotp(base32Decode(secret), stepAt(now), hmac, digits);

// One step either side for clock drift; a step at or before the last one used is a replay.
export async function verifyCode({ secret, code, now, lastStep }, hmac) {
  if (!secret) return { ok: false, reason: 'not set up' };
  if (!/^\d{6}$/.test(String(code ?? ''))) return { ok: false, reason: 'format' };
  const key = base32Decode(secret);
  const step = stepAt(now);
  for (const s of [step - 1, step, step + 1]) {
    if (await hotp(key, s, hmac) !== code) continue;
    return lastStep !== null && lastStep !== undefined && s <= lastStep ? { ok: false, reason: 'replayed' } : { ok: true, step: s };
  }
  return { ok: false, reason: 'wrong' };
}
// The person's setup: none (never, or reset by an admin), active, or expired by the admin's date.
export function signingState(setup, today) {
  if (!setup || setup.reset) return 'none';
  return setup.expires && setup.expires < today ? 'expired' : 'active';
}
export const otpauthUri = ({ secret, account, issuer }) => `otpauth://totp/${encodeURIComponent(issuer)}:${encodeURIComponent(account)}?secret=${secret}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=${STEP_SECONDS}`;
// What the approver states with the code; it goes on the record and into the signed copy's hash.
export const intentLine = (reviewer) => `I approve this wording as ${reviewer.role?.trim() || reviewer.name}`;
export const SIGN_ERRORS = { 'not set up': 'Set up your signing code first.', format: 'Type the six-digit code from your authenticator app.', wrong: 'That code is not right · check the time on your phone and try the current code.', replayed: 'That code was already used · wait for the next one.' };

// E16 (revised): a signing code from an authenticator app, the method Comala Cloud uses. RFC 6238 vectors first.
import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { base32Decode, base32Encode, hotp, intentLine, otpauthUri, signingState, totp, verifyCode } from '../src/signing.js';

const hmac = (key, msg) => new Uint8Array(createHmac('sha1', Buffer.from(key)).update(Buffer.from(msg)).digest());
const RFC_SECRET = base32Encode(new TextEncoder().encode('12345678901234567890'));
const at = (seconds) => seconds * 1000;

describe('RFC 6238 test vectors (SHA-1, 8 digits)', () => {
  const vectors = [[59, '94287082'], [1111111109, '07081804'], [1111111111, '14050471'], [1234567890, '89005924'], [2000000000, '69279037'], [20000000000, '65353130']];
  for (const [t, code] of vectors) it(`T=${t} → ${code}`, async () => { expect(await totp(RFC_SECRET, at(t), hmac, 8)).toBe(code); });
  it('six digits are the last six', async () => { expect(await totp(RFC_SECRET, at(59), hmac)).toBe('287082'); });
  it('RFC 4226 HOTP counter 0 and 9', async () => {
    const key = new TextEncoder().encode('12345678901234567890');
    expect(await hotp(key, 0, hmac)).toBe('755224');
    expect(await hotp(key, 9, hmac)).toBe('520489');
  });
});

describe('base32', () => {
  it('round-trips and ignores spaces, case and padding', () => {
    const bytes = new Uint8Array([0, 1, 2, 250, 255, 7, 9]);
    expect(base32Decode(base32Encode(bytes).toLowerCase().replace(/(.{4})/g, '$1 ') + '==')).toEqual(bytes);
  });
  it('refuses a character outside the alphabet', () => { expect(() => base32Decode('AB1C')).toThrow('base32'); });
});

describe('verifyCode', () => {
  const now = at(1111111111); // step 37037037
  it('accepts the current code and returns its step', async () => {
    expect(await verifyCode({ secret: RFC_SECRET, code: '050471', now, lastStep: null }, hmac)).toEqual({ ok: true, step: 37037037 });
  });
  it('refuses a wrong code', async () => {
    expect(await verifyCode({ secret: RFC_SECRET, code: '123456', now, lastStep: null }, hmac)).toEqual({ ok: false, reason: 'wrong' });
  });
  it('refuses a code that is not six digits', async () => {
    expect((await verifyCode({ secret: RFC_SECRET, code: '05047', now, lastStep: null }, hmac)).reason).toBe('format');
    expect((await verifyCode({ secret: RFC_SECRET, code: '', now, lastStep: null }, hmac)).reason).toBe('format');
  });
  it('accepts one step either side, and not two', async () => {
    const prev = await totp(RFC_SECRET, now - 30000, hmac), next = await totp(RFC_SECRET, now + 30000, hmac);
    const prev2 = await totp(RFC_SECRET, now - 60000, hmac), next2 = await totp(RFC_SECRET, now + 60000, hmac);
    expect(await verifyCode({ secret: RFC_SECRET, code: prev, now, lastStep: null }, hmac)).toEqual({ ok: true, step: 37037036 });
    expect(await verifyCode({ secret: RFC_SECRET, code: next, now, lastStep: null }, hmac)).toEqual({ ok: true, step: 37037038 });
    expect((await verifyCode({ secret: RFC_SECRET, code: prev2, now, lastStep: null }, hmac)).ok).toBe(false);
    expect((await verifyCode({ secret: RFC_SECRET, code: next2, now, lastStep: null }, hmac)).ok).toBe(false);
  });
  it('refuses a replayed code, and any code from the same or an earlier step', async () => {
    expect(await verifyCode({ secret: RFC_SECRET, code: '050471', now, lastStep: 37037037 }, hmac)).toEqual({ ok: false, reason: 'replayed' });
    const prev = await totp(RFC_SECRET, now - 30000, hmac);
    expect((await verifyCode({ secret: RFC_SECRET, code: prev, now, lastStep: 37037037 }, hmac)).reason).toBe('replayed');
  });
  it('with no secret set up, says so', async () => {
    expect((await verifyCode({ secret: null, code: '050471', now, lastStep: null }, hmac)).reason).toBe('not set up');
  });
});

describe('setup state and reset', () => {
  it('is none, active, or expired by the admin date', () => {
    expect(signingState(null, '2026-11-19')).toBe('none');
    expect(signingState({ at: 't' }, '2026-11-19')).toBe('active');
    expect(signingState({ at: 't', expires: '2026-11-19' }, '2026-11-19')).toBe('active');
    expect(signingState({ at: 't', expires: '2026-11-18' }, '2026-11-19')).toBe('expired');
  });
  it('a reset setup reads none, so the next approval asks for a new setup', () => {
    expect(signingState({ at: 't', reset: '2026-11-19T09:00:00Z' }, '2026-11-19')).toBe('none');
  });
  it('the otpauth URI names the issuer and the account, and carries the secret once', () => {
    const uri = otpauthUri({ secret: 'JBSWY3DPEHPK3PXP', account: 'Lim Wei', issuer: 'Policy Approvals' });
    expect(uri).toBe('otpauth://totp/Policy%20Approvals:Lim%20Wei?secret=JBSWY3DPEHPK3PXP&issuer=Policy%20Approvals&algorithm=SHA1&digits=6&period=30');
  });
  it('the intent line names the role, or the person when there is none', () => {
    expect(intentLine({ role: 'Legal', name: 'Lim Wei' })).toBe('I approve this wording as Legal');
    expect(intentLine({ role: '', name: 'Lim Wei' })).toBe('I approve this wording as Lim Wei');
  });
});

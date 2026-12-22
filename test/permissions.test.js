import { describe, expect, it, vi } from 'vitest';
import { userCan } from '../src/permissions.js';

const client = (reply) => ({ requestConfluence: vi.fn(async () => reply) });
const ok = (body) => ({ ok: true, json: async () => body });

describe('userCan', () => {
  it('asks Confluence about that person and operation and says yes only on hasPermission true', async () => {
    const c = client(ok({ hasPermission: true }));
    expect(await userCan(c, '42', 'acc-1', 'update')).toBe(true);
    const [, init] = c.requestConfluence.mock.calls[0];
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body)).toEqual({ subject: { type: 'user', identifier: 'acc-1' }, operation: 'update' });
  });
  it('says no when Confluence says no', async () => {
    expect(await userCan(client(ok({ hasPermission: false })), '42', 'acc-1', 'update')).toBe(false);
  });
  it('fails closed on an error status, a throw, an odd body, or a missing account', async () => {
    expect(await userCan(client({ ok: false, status: 403 }), '42', 'acc-1', 'read')).toBe(false);
    expect(await userCan({ requestConfluence: async () => { throw new Error('down'); } }, '42', 'acc-1', 'read')).toBe(false);
    expect(await userCan(client(ok({})), '42', 'acc-1', 'read')).toBe(false);
    const c = client(ok({ hasPermission: true }));
    expect(await userCan(c, '42', undefined, 'read')).toBe(false);
    expect(c.requestConfluence).not.toHaveBeenCalled();
  });
});

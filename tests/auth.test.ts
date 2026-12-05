import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import type { Server } from 'node:http';
import { createApp } from '../server/app.js';
import { openDatabase } from '../server/database.js';
import { AuthRepository } from '../server/repositories/auth-repository.js';
import { SymptomRepository } from '../server/repositories/symptom-repository.js';
import { hashPassword, verifyPassword } from '../server/security/passwords.js';
import { tokenHash } from '../server/security/sessions.js';
import type { User } from '../shared/auth.js';

const db = openDatabase(':memory:');
const accounts = new AuthRepository(db);
let server: Server;
let base: string;
let alice: { user: User; cookie: string };
let bob: { user: User; cookie: string };
const password = 'A-long-unique-test-password!';
function request(
  path: string,
  body?: unknown,
  cookie?: string,
  method = 'POST',
  headers: Record<string, string> = {},
) {
  return fetch(`${base}${path}`, {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
      ...headers,
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
}
async function register(name: string, email: string) {
  const response = await request('/api/auth/register', { name, email, password });
  assert.equal(response.status, 201);
  return {
    user: (await response.json()).user as User,
    cookie: response.headers.get('set-cookie')!.split(';')[0],
  };
}
before(async () => {
  server = createApp(new SymptomRepository(db), accounts).listen(0, '127.0.0.1');
  await new Promise<void>((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  const address = server.address();
  assert(address && typeof address !== 'string');
  base = `http://127.0.0.1:${address.port}`;
  alice = await register('Alice Patient', 'Alice@example.test');
  bob = await register('Bob Patient', 'bob@example.test');
});
after(async () => {
  server.closeAllConnections();
  await new Promise<void>((resolve) => server.close(() => resolve()));
  db.close();
});

describe('account registration and session security', () => {
  it('normalizes email and never returns password hashes or tokens in JSON', async () => {
    assert.equal(alice.user.email, 'alice@example.test');
    assert.notEqual(alice.user.id, bob.user.id);
    assert(!('passwordHash' in alice.user));
    const response = await request('/api/auth/session', undefined, alice.cookie, 'GET');
    const body = await response.json();
    assert.equal(body.user.id, alice.user.id);
    assert(!('passwordHash' in body.user));
    assert.equal(response.headers.get('cache-control'), 'no-store');
  });
  it('stores only a hash of the session token', () => {
    const raw = alice.cookie.split('=')[1];
    const record = db
      .prepare('SELECT token_hash FROM sessions WHERE user_id = ?')
      .get(alice.user.id) as { token_hash: string };
    assert.equal(record.token_hash, tokenHash(raw));
    assert.notEqual(record.token_hash, raw);
  });
  it('uses HttpOnly, SameSite, path-scoped cookies and rotates on login', async () => {
    const response = await request('/api/auth/login', { email: alice.user.email, password });
    assert.equal(response.status, 200);
    const cookie = response.headers.get('set-cookie')!;
    assert.match(cookie, /HttpOnly/i);
    assert.match(cookie, /SameSite=Strict/i);
    assert.match(cookie, /Path=\//i);
    assert.notEqual(cookie.split(';')[0], alice.cookie);
    // Keep the original session for the password revocation test below.
  });
  it('rejects duplicate emails case-insensitively', async () => {
    const response = await request('/api/auth/register', {
      name: 'Different name',
      email: 'ALICE@example.test',
      password,
    });
    assert.equal(response.status, 409);
  });
  it('rejects empty names, invalid email addresses, and weak passwords', async () => {
    for (const body of [
      { name: ' ', email: 'valid@example.test', password },
      { name: 'Valid Name', email: 'bad-email', password },
      { name: 'Valid Name', email: 'valid@example.test', password: 'short' },
    ]) {
      const response = await request('/api/auth/register', body);
      assert.equal(response.status, 400);
      assert((await response.json()).error.fields);
    }
  });
  it('uses the same generic error for unknown accounts and wrong passwords', async () => {
    const unknown = await request('/api/auth/login', { email: 'unknown@example.test', password });
    const wrong = await request('/api/auth/login', {
      email: alice.user.email,
      password: 'incorrect-password-value',
    });
    assert.equal(unknown.status, 401);
    assert.equal(wrong.status, 401);
    assert.deepEqual(await unknown.json(), await wrong.json());
  });
  it('does not return private records without a valid session', async () => {
    for (const path of [
      `/api/patients/${alice.user.id}/symptoms`,
      `/api/patients/${alice.user.id}/trends`,
    ])
      assert.equal((await request(path, undefined, undefined, 'GET')).status, 401);
    assert.equal(
      (
        await request('/api/symptoms', {
          patientId: alice.user.id,
          description: 'note',
          severity: 4,
        })
      ).status,
      401,
    );
    const session = await request(
      '/api/auth/session',
      undefined,
      'healthtrack_session=garbage',
      'GET',
    );
    assert.equal((await session.json()).user, null);
  });
  it('rejects expired sessions', async () => {
    const expired = 'a'.repeat(64);
    accounts.createSession(tokenHash(expired), alice.user.id, Date.now() - 1000);
    const response = await request(
      `/api/patients/${alice.user.id}/symptoms`,
      undefined,
      `healthtrack_session=${expired}`,
      'GET',
    );
    assert.equal(response.status, 401);
  });
  it('rejects forged origins on account mutations', async () => {
    const response = await request('/api/auth/logout', undefined, alice.cookie, 'POST', {
      Origin: 'https://other.example',
    });
    assert.equal(response.status, 403);
    const session = await request('/api/auth/session', undefined, alice.cookie, 'GET');
    assert.equal((await session.json()).user.id, alice.user.id);
  });
});

describe('record ownership', () => {
  it('prevents patients from writing or reading another patient’s data', async () => {
    const payload = { patientId: alice.user.id, description: 'Alice private note.', severity: 3 };
    assert.equal((await request('/api/symptoms', payload, alice.cookie)).status, 201);
    assert.equal((await request('/api/symptoms', payload, bob.cookie)).status, 403);
    for (const endpoint of ['symptoms', 'trends'])
      assert.equal(
        (await request(`/api/patients/${alice.user.id}/${endpoint}`, undefined, bob.cookie, 'GET'))
          .status,
        403,
      );
    const response = await request(
      `/api/patients/${bob.user.id}/symptoms`,
      undefined,
      bob.cookie,
      'GET',
    );
    assert.deepEqual((await response.json()).data, []);
  });
});

describe('profile and account changes', () => {
  it('updates profile details and preserves history and immutable email', async () => {
    const response = await request(
      '/api/auth/profile',
      { name: 'Alice Updated', phone: '+91 98765 43210', dateOfBirth: '1994-03-15' },
      alice.cookie,
      'PATCH',
    );
    assert.equal(response.status, 200);
    const user = (await response.json()).user;
    assert.equal(user.name, 'Alice Updated');
    assert.equal(user.dateOfBirth, '1994-03-15');
    assert.equal(user.email, alice.user.email);
    assert.equal(user.id, alice.user.id);
    const logs = await request(
      `/api/patients/${alice.user.id}/symptoms`,
      undefined,
      alice.cookie,
      'GET',
    );
    assert.equal((await logs.json()).data.length, 1);
  });
  it('rejects invalid dates, phone numbers, and attempts to change account identity', async () => {
    const profile = { name: 'Alice Patient', phone: '', dateOfBirth: '' };
    for (const fields of [
      { dateOfBirth: '2999-01-01' },
      { dateOfBirth: '2000-02-30' },
      { phone: 'invalid phone' },
      { email: 'replacement@example.test' },
      { id: bob.user.id },
    ])
      assert.equal(
        (await request('/api/auth/profile', { ...profile, ...fields }, alice.cookie, 'PATCH'))
          .status,
        400,
      );
  });
  it('requires the current password before changing credentials', async () => {
    const response = await request(
      '/api/auth/password',
      { currentPassword: 'wrong-password', newPassword: 'new-valid-password-value' },
      alice.cookie,
    );
    assert.equal(response.status, 400);
    assert((await response.json()).error.fields.currentPassword);
  });
  it('changes the password, rotates the current session, and revokes all older sessions', async () => {
    const replacement = 'A-different-unique-password!';
    const oldHash = accounts.findById(alice.user.id)!.passwordHash;
    const response = await request(
      '/api/auth/password',
      { currentPassword: password, newPassword: replacement },
      alice.cookie,
    );
    assert.equal(response.status, 200);
    const newCookie = response.headers.get('set-cookie')!.split(';')[0];
    assert.notEqual(newCookie, alice.cookie);
    assert.notEqual(accounts.findById(alice.user.id)!.passwordHash, oldHash);
    assert.equal(
      (await request(`/api/patients/${alice.user.id}/symptoms`, undefined, alice.cookie, 'GET'))
        .status,
      401,
    );
    assert.equal(
      (await request(`/api/patients/${alice.user.id}/symptoms`, undefined, newCookie, 'GET'))
        .status,
      200,
    );
    assert.equal(
      (await request('/api/auth/login', { email: alice.user.email, password })).status,
      401,
    );
    assert.equal(
      (await request('/api/auth/login', { email: alice.user.email, password: replacement })).status,
      200,
    );
    alice.cookie = newCookie;
  });
  it('logs out on the server and rejects replay of the revoked cookie', async () => {
    const response = await request('/api/auth/logout', undefined, alice.cookie);
    assert.equal(response.status, 200);
    assert.match(response.headers.get('set-cookie')!, /Expires=Thu, 01 Jan 1970/i);
    assert.equal(
      (await request(`/api/patients/${alice.user.id}/symptoms`, undefined, alice.cookie, 'GET'))
        .status,
      401,
    );
    assert.equal(
      (
        await request('/api/auth/session', undefined, alice.cookie, 'GET').then((response) =>
          response.json(),
        )
      ).user,
      null,
    );
  });
});

describe('password hashing', () => {
  it('uses independent salts, verifies correct passwords, and rejects incorrect ones', async () => {
    const first = await hashPassword(password);
    const second = await hashPassword(password);
    assert.notEqual(first, second);
    assert(!first.includes(password));
    assert(await verifyPassword(password, first));
    assert.equal(await verifyPassword('incorrect', first), false);
  });
});

describe('authentication throttling', () => {
  it('bounds repeated login attempts and supplies a retry interval', async () => {
    let response: Response | undefined;
    for (let index = 0; index < 21; index++) response = await request('/api/auth/login', {});
    assert.equal(response!.status, 429);
    assert(Number(response!.headers.get('retry-after')) > 0);
    assert.equal((await response!.json()).error.code, 'RATE_LIMITED');
  });
  it('also bounds account creation attempts', async () => {
    let response: Response | undefined;
    for (let index = 0; index < 11; index++) response = await request('/api/auth/register', {});
    assert.equal(response!.status, 429);
  });
});

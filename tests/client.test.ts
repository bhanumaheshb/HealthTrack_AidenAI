import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { api, RequestError } from '../src/lib/api.js';

const originalFetch = globalThis.fetch;
const entry = { patientId: 'patient-test', description: 'A fictional symptom.', severity: 3 };
afterEach(() => {
  globalThis.fetch = originalFetch;
});
describe('submission failure feedback', () => {
  it('turns a network failure into actionable patient-facing feedback', async () => {
    globalThis.fetch = async () => {
      throw new TypeError('Failed to fetch');
    };
    await assert.rejects(
      api.create(entry),
      (error) => error instanceof RequestError && error.message.includes('Check your connection'),
    );
  });
  it('rejects server failures with the returned user-facing message', async () => {
    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          error: {
            code: 'INTERNAL_ERROR',
            message: 'We could not save your entry. Please try again.',
          },
        }),
        { status: 500 },
      );
    await assert.rejects(
      api.create(entry),
      (error) =>
        error instanceof RequestError &&
        error.status === 500 &&
        error.message === 'We could not save your entry. Please try again.',
    );
  });
  it('retains field-specific validation feedback from the API', async () => {
    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Check the entry.',
            fields: { severity: 'Severity must be between 1 and 10.' },
          },
        }),
        { status: 400 },
      );
    await assert.rejects(
      api.create(entry),
      (error) =>
        error instanceof RequestError &&
        error.fields.severity === 'Severity must be between 1 and 10.',
    );
  });
});

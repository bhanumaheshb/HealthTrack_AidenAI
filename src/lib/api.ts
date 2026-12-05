import type { ApiError, CreateSymptom, SymptomLog, TrendDay } from '../../shared/symptoms';
import type {
  ChangePasswordInput,
  LoginInput,
  ProfileInput,
  RegisterInput,
  User,
} from '../../shared/auth';

export class RequestError extends Error {
  constructor(
    message: string,
    public readonly fields: Record<string, string> = {},
    public readonly status = 0,
  ) {
    super(message);
    this.name = 'RequestError';
  }
}
async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      ...init,
      credentials: 'same-origin',
      signal: init?.signal
        ? AbortSignal.any([init.signal, AbortSignal.timeout(15_000)])
        : AbortSignal.timeout(15_000),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError' && init?.signal?.aborted)
      throw error;
    throw new RequestError('We couldn’t reach HealthTrack. Check your connection and try again.');
  }
  if (!response.ok) {
    if (response.status === 401 && !path.endsWith('/login'))
      window.dispatchEvent(new Event('healthtrack:session-ended'));
    const body = (await response.json().catch(() => null)) as ApiError | null;
    throw new RequestError(
      body?.error?.message ?? 'Something went wrong. Please try again.',
      body?.error?.fields,
      response.status,
    );
  }
  return response.json() as Promise<T>;
}
const json = (body: unknown, method = 'POST'): RequestInit => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});
export const api = {
  session: (signal?: AbortSignal) =>
    request<{ user: User | null }>('/api/auth/session', { signal }),
  register: (input: RegisterInput) => request<{ user: User }>('/api/auth/register', json(input)),
  login: (input: LoginInput) => request<{ user: User }>('/api/auth/login', json(input)),
  logout: () => request<{ message: string }>('/api/auth/logout', { method: 'POST' }),
  profile: (input: ProfileInput) =>
    request<{ user: User; message: string }>('/api/auth/profile', json(input, 'PATCH')),
  password: (input: ChangePasswordInput) =>
    request<{ message: string }>('/api/auth/password', json(input)),
  logs: (patientId: string, signal?: AbortSignal) =>
    request<{ data: SymptomLog[] }>(`/api/patients/${encodeURIComponent(patientId)}/symptoms`, {
      signal,
    }),
  trends: (patientId: string, signal?: AbortSignal) =>
    request<{ data: TrendDay[] }>(
      `/api/patients/${encodeURIComponent(patientId)}/trends?timeZone=${encodeURIComponent(Intl.DateTimeFormat().resolvedOptions().timeZone)}`,
      { signal },
    ),
  create: (entry: CreateSymptom) =>
    request<{ data: SymptomLog; message: string }>('/api/symptoms', json(entry)),
};

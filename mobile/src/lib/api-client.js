export class ApiError extends Error {
  constructor(message, { status = 0, code = 'request_failed', fields = {}, meta = {} } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.fields = fields;
    this.meta = meta;
  }
}

// Keeping transport independent of React makes refresh and cancellation testable.
export function createApiClient({ baseUrl, fetchImpl = (...args) => fetch(...args), timeout = 20000 }) {
  let accessToken = null;
  let generation = 0;
  let refreshHandler = null;
  let refreshPromise = null;
  const tokenListeners = new Set();
  function setAccessToken(token) {
    const next = token || null;
    if (next === accessToken) return;
    accessToken = next;
    tokenListeners.forEach((listener) => listener(next));
  }

  const staleSession = () => new ApiError('Your session changed. Please try again.', { code: 'session_changed' });

  async function request(path, { method = 'GET', body, auth = true, retry = true, signal, timeoutMs = timeout } = {}) {
    const startedGeneration = generation;
    const startedToken = accessToken;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const abort = () => controller.abort();
    signal?.addEventListener('abort', abort, { once: true });
    if (signal?.aborted) controller.abort();
    const multipart = typeof FormData !== 'undefined' && body instanceof FormData;
    const headers = { Accept: 'application/json' };
    if (body !== undefined && !multipart) headers['Content-Type'] = 'application/json';
    if (auth && accessToken) headers.Authorization = `Bearer ${accessToken}`;

    let response;
    let payload;
    try {
      response = await fetchImpl(`${baseUrl}${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : multipart ? body : JSON.stringify(body),
        signal: controller.signal,
      });
      const text = await response.text();
      try { payload = text ? JSON.parse(text) : null; } catch { payload = null; }
    } catch (error) {
      if (auth && startedGeneration !== generation) throw staleSession();
      throw new ApiError(
        error.name === 'AbortError'
          ? 'The request took too long. Please try again.'
          : 'We could not connect. Check your connection and try again.',
        { code: error.name === 'AbortError' ? 'timeout' : 'network_error' },
      );
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', abort);
    }

    if (auth && startedGeneration !== generation) throw staleSession();
    if (response.status === 401 && payload?.code !== 'invalid_credentials' && auth && retry && refreshHandler) {
      // Another request may already have refreshed while this response was in flight.
      if (accessToken && accessToken !== startedToken) {
        return request(path, { method, body, auth, retry: false, signal, timeoutMs });
      }
      // A burst of expired requests must rotate the refresh token only once.
      if (!refreshPromise) {
        const handler = refreshHandler;
        const pending = Promise.resolve().then(() => handler());
        refreshPromise = pending;
        pending.finally(() => {
          if (refreshPromise === pending) refreshPromise = null;
        }).catch(() => {});
      }
      const nextToken = await refreshPromise;
      if (startedGeneration !== generation) throw staleSession();
      setAccessToken(nextToken);
      return request(path, { method, body, auth, retry: false, signal, timeoutMs });
    }
    if (!response.ok || payload?.success === false) {
      throw new ApiError(payload?.message || 'Something went wrong. Please try again.', {
        status: response.status,
        code: payload?.code || 'request_failed',
        fields: payload?.fields || {},
        meta: payload?.meta || {},
      });
    }
    if (response.status === 204) return null;
    if (!payload || !Object.prototype.hasOwnProperty.call(payload, 'data')) {
      throw new ApiError('The server returned an unexpected response. Please try again.', { code: 'invalid_response' });
    }
    return payload.data;
  }

  return {
    request,
    setAccessToken,
    getAccessToken() { return accessToken; },
    subscribeToken(listener) { tokenListeners.add(listener); return () => tokenListeners.delete(listener); },
    setRefreshHandler(handler) { refreshHandler = handler; },
    getGeneration() { return generation; },
    invalidateSession() {
      generation += 1;
      setAccessToken(null);
      refreshPromise = null;
      return generation;
    },
  };
}

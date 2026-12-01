import { env } from '../config/env.js';

class PushTransportError extends Error {
  constructor(code, retryable) { super(code); this.code = code; this.retryable = retryable; }
}
async function request(endpoint, payload) {
  let response;
  try {
    response = await fetch(`https://exp.host/--/api/v2/push/${endpoint}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...(env.push.accessToken ? { Authorization: `Bearer ${env.push.accessToken}` } : {}) }, body: JSON.stringify(payload), signal: AbortSignal.timeout(15000) });
  } catch { throw new PushTransportError('provider_network_error', true); }
  if (!response.ok) throw new PushTransportError(response.status === 429 ? 'provider_rate_limited' : response.status >= 500 ? 'provider_unavailable' : 'provider_request_rejected', response.status === 429 || response.status >= 500);
  let result; try { result = await response.json(); } catch { throw new PushTransportError('provider_invalid_response', true); }
  if (result.errors?.length) throw new PushTransportError('provider_request_rejected', false);
  return result.data;
}
export const expoPushTransport = {
  async send(message) { const tickets = await request('send', [message]); if (!Array.isArray(tickets) || tickets.length !== 1) throw new PushTransportError('provider_invalid_response', true); return tickets[0]; },
  async receipt(id) { const receipts = await request('getReceipts', { ids: [id] }); return receipts?.[id] || null; },
};

import 'dotenv/config';

const BASE = (process.env.TEXTBEE_BASE_URL || 'https://api.textbee.dev/api/v1').replace(/\/$/, '');

export async function textbeeRequest(endpoint, options = {}) {
  const key = process.env.TEXTBEE_API_KEY;
  if (!key || key === 'PASTE_YOUR_NEW_API_KEY_HERE') {
    const error = new Error('Configure TEXTBEE_API_KEY in server/.env using a newly generated key.');
    error.status = 503;
    throw error;
  }

  const response = await fetch(`${BASE}${endpoint}`, {
    ...options,
    headers: {
      'x-api-key': key,
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers
    }
  });

  const raw = await response.text();
  let payload;
  try { payload = raw ? JSON.parse(raw) : {}; } catch { payload = { message: raw }; }

  if (!response.ok) {
    const error = new Error(payload.message || payload.error || `TextBee request failed (${response.status})`);
    error.status = response.status;
    throw error;
  }
  return payload;
}

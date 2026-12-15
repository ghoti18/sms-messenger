import 'dotenv/config';
import express from 'express';
import { randomUUID } from 'node:crypto';
import cors from 'cors';
import { all, run } from './db.js';
import { textbeeRequest } from './textbee.js';

const app = express();
app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173' }));
app.use(express.json({ limit: '32kb' }));

function unwrapList(payload) {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.data?.data)) return payload.data.data;
  return [];
}

function mapMessage(m) {
  const id = String(m._id || m.id || m.smsId || `${m.createdAt || Date.now()}-${m.sender || m.recipient || Math.random()}`);
  const direction = String(m.direction || (m.sender || m.from ? 'received' : 'sent')).toLowerCase();
  const phone = direction === 'received'
    ? (m.sender || m.from || m.contactNumber || m.contact || '')
    : (m.recipient || m.to || m.contactNumber || m.contact || '');
  return {
    id,
    direction: direction === 'received' ? 'received' : 'sent',
    phone: String(phone),
    message: String(m.message || m.body || m.text || ''),
    status: String(m.status || (direction === 'received' ? 'received' : 'pending')),
    created_at: m.createdAt || m.created_at || m.sentAt || new Date().toISOString(),
    raw_json: JSON.stringify(m)
  };
}

app.get('/api/health', (_req, res) => res.json({ ok: true }));

app.get('/api/devices', async (_req, res, next) => {
  try {
    const payload = await textbeeRequest('/gateway/devices');
    const devices = unwrapList(payload).map(d => ({
      id: d._id, name: d.name || `${d.manufacturer || ''} ${d.model || 'Android phone'}`.trim(),
      enabled: d.enabled, isDefault: d.isDefault, receiveSMSEnabled: d.receiveSMSEnabled,
      lastHeartbeat: d.lastHeartbeat || null
    }));
    res.json({ devices });
  } catch (e) { next(e); }
});

app.get('/api/messages', async (req, res, next) => {
  try {
    const limit = Math.min(Math.max(Number(req.query.limit) || 100, 1), 100);
    const params = new URLSearchParams({ limit: String(limit), page: '1' });
    if (req.query.direction === 'sent' || req.query.direction === 'received') params.set('direction', req.query.direction);
    const payload = await textbeeRequest(`/gateway/messages?${params.toString()}`);
    const incoming = unwrapList(payload).map(mapMessage);

    for (const m of incoming) {
      await run(
        `INSERT INTO messages (id,direction,phone,message,status,created_at,raw_json)
         VALUES (?,?,?,?,?,?,?)
         ON CONFLICT(id) DO UPDATE SET status=excluded.status, raw_json=excluded.raw_json`,
        [m.id,m.direction,m.phone,m.message,m.status,m.created_at,m.raw_json]
      );
    }
    const rows = await all('SELECT * FROM messages ORDER BY datetime(created_at) DESC LIMIT 300');
    res.json({ messages: rows, synced: incoming.length });
  } catch (e) { next(e); }
});

app.post('/api/messages/send', async (req, res, next) => {
  try {
    const phone = String(req.body.phone || '').trim();
    const message = String(req.body.message || '').trim();
    if (!/^\+?[1-9]\d{7,14}$/.test(phone.replace(/[\s().-]/g, ''))) {
      return res.status(400).json({ error: 'Enter a valid phone number, preferably in international format such as +639XXXXXXXXX.' });
    }
    if (!message) return res.status(400).json({ error: 'Message cannot be empty.' });
    if (Buffer.byteLength(message, 'utf8') > 9000) return res.status(400).json({ error: 'Message is too long for TextBee (maximum 9000 bytes).' });

    const cleanPhone = phone.replace(/[\s().-]/g, '');
    const body = { recipients: [cleanPhone], message };
    if (process.env.TEXTBEE_DEVICE_ID) body.deviceId = process.env.TEXTBEE_DEVICE_ID;

    const payload = await textbeeRequest('/gateway/send-sms', {
      method: 'POST',
      headers: { 'Idempotency-Key': `sms-${randomUUID()}` },
      body: JSON.stringify(body)
    });

    const result = payload.data || payload;
    const id = `local-${randomUUID()}`;
    await run(
      `INSERT INTO messages (id,direction,phone,message,status,created_at,raw_json) VALUES (?,?,?,?,?,?,?)`,
      [id,'sent',cleanPhone,message,'pending',new Date().toISOString(),JSON.stringify(result)]
    );
    res.json({ success: true, message: result.message || 'TextBee accepted the SMS request.', smsBatchId: result.smsBatchId || null });
  } catch (e) { next(e); }
});

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(err.status || 500).json({ error: err.message || 'Unexpected server error.' });
});

const port = Number(process.env.PORT) || 5000;
app.listen(port, () => console.log(`SMS backend running at http://localhost:${port}`));

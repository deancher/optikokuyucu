const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_FILE = process.env.DATA_FILE || path.join(__dirname, 'optik_data.json');
const API_KEY = (process.env.ADMIN_API_KEY || '').trim();
const SUPABASE_URL = (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
const SUPABASE_KEY = (process.env.SUPABASE_KEY || '').trim();
const ROW_ID = 'matematik_optik';
const useSupabase = Boolean(SUPABASE_URL && SUPABASE_KEY);

if (!API_KEY) console.warn('UYARI: ADMIN_API_KEY tanımlı değil, API kapalı kalacak.');
console.log(useSupabase ? 'Supabase kalıcı depolama aktif.' : 'UYARI: Supabase tanımlı değil, yerel dosya modu (Render ücretsiz planda kalıcı değildir).');

app.use(express.json({ limit: '20mb' }));

const sbHeaders = () => ({
  apikey: SUPABASE_KEY,
  Authorization: `Bearer ${SUPABASE_KEY}`,
  'Content-Type': 'application/json'
});

async function readState() {
  if (useSupabase) {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/app_state?id=eq.${ROW_ID}&select=data`, { headers: sbHeaders() });
    if (!r.ok) throw new Error(`Supabase okuma hatası (${r.status}): ${await r.text()}`);
    const rows = await r.json();
    return rows[0] && rows[0].data && typeof rows[0].data === 'object' ? rows[0].data : { revision: 0, data: {} };
  }
  if (fs.existsSync(DATA_FILE)) return JSON.parse(fs.readFileSync(DATA_FILE, 'utf-8'));
  return { revision: 0, data: {} };
}

async function writeState(state) {
  if (useSupabase) {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/app_state?on_conflict=id`, {
      method: 'POST',
      headers: { ...sbHeaders(), Prefer: 'resolution=merge-duplicates' },
      body: JSON.stringify([{ id: ROW_ID, data: state, updated_at: new Date().toISOString() }])
    });
    if (!r.ok) throw new Error(`Supabase yazma hatası (${r.status}): ${await r.text()}`);
    return;
  }
  const tmp = `${DATA_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(state), 'utf-8');
  fs.renameSync(tmp, DATA_FILE);
}

function auth(req, res, next) {
  if (!API_KEY) return res.status(503).json({ error: 'Sunucuda ADMIN_API_KEY tanımlı değil.' });
  if ((req.get('x-api-key') || '').trim() !== API_KEY) return res.status(401).json({ error: 'Geçersiz anahtar.' });
  next();
}

let queue = Promise.resolve();

app.get('/api/data', auth, async (req, res) => {
  try {
    const s = await readState();
    res.json({ revision: s.revision || 0, data: s.data || {} });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.put('/api/data', auth, (req, res) => {
  queue = queue.then(async () => {
    try {
      const { data, revision } = req.body || {};
      if (!data || typeof data !== 'object') return res.status(400).json({ error: 'Geçersiz veri.' });
      const cur = await readState();
      const curRev = cur.revision || 0;
      if (revision !== -1 && revision !== curRev) {
        return res.status(409).json({ error: 'Sunucudaki veri daha yeni.', revision: curRev, data: cur.data || {} });
      }
      const next = { revision: curRev + 1, data };
      await writeState(next);
      res.json({ revision: next.revision });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });
});

app.get('/healthz', (req, res) => res.send('ok'));
app.use(express.static(path.join(__dirname, 'public')));

app.listen(PORT, () => console.log(`Matematik Optik sunucusu ${PORT} portunda.`));

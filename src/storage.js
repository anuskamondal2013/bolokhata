// Offline-first local device storage engine for BoloKhata

const ENTRIES_KEY = 'bolokhata_entries_v1';
const PREFS_KEY = 'bolokhata_prefs_v1';
const ALLOWED_CATEGORIES = new Set([
  'sales', 'groceries', 'food', 'transport', 'bills',
  'salary', 'loan', 'business', 'other'
]);

function generateId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `bk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function sanitizeEntry(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const amount = Number(raw.amount);
  if (!Number.isFinite(amount) || amount <= 0 || amount > 99999999) return null;

  const entryDate = typeof raw.entryDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.entryDate)
    ? raw.entryDate
    : new Date().toISOString().slice(0, 10);

  const category = typeof raw.category === 'string' && ALLOWED_CATEGORIES.has(raw.category)
    ? raw.category
    : 'other';

  const now = Date.now();
  return {
    id: typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim().slice(0, 80) : generateId(),
    type: raw.type === 'credit' ? 'credit' : 'debit',
    amount: Math.round(amount * 100) / 100,
    currency: raw.currency === 'BDT' ? 'BDT' : 'INR',
    party: String(raw.party || '').trim().slice(0, 80),
    category,
    description: String(raw.description || '').trim().slice(0, 240) || 'লেনদেন',
    rawTranscript: String(raw.rawTranscript || raw.description || '').trim().slice(0, 400),
    entryDate,
    source: raw.source === 'manual' ? 'manual' : 'voice',
    createdAtMs: Number.isFinite(Number(raw.createdAtMs)) ? Number(raw.createdAtMs) : now,
    updatedAtMs: Number.isFinite(Number(raw.updatedAtMs)) ? Number(raw.updatedAtMs) : now
  };
}

function readAll() {
  try {
    const raw = localStorage.getItem(ENTRIES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map(sanitizeEntry).filter(Boolean);
  } catch {
    return [];
  }
}

function writeAll(list) {
  localStorage.setItem(ENTRIES_KEY, JSON.stringify(list));
}

export function listEntries() {
  return readAll();
}

export function createEntry(entryData) {
  const now = Date.now();
  const entry = sanitizeEntry({
    ...entryData,
    id: generateId(),
    createdAtMs: now,
    updatedAtMs: now
  });
  if (!entry) throw new Error('INVALID_ENTRY');
  const list = readAll();
  list.push(entry);
  writeAll(list);
  return entry;
}

export function restoreEntryObject(entry) {
  const valid = sanitizeEntry(entry);
  if (!valid) return null;
  const list = readAll();
  if (!list.some((x) => x.id === valid.id)) {
    list.push(valid);
    writeAll(list);
  }
  return valid;
}

export function updateEntry(id, updates) {
  const list = readAll();
  const idx = list.findIndex((item) => item.id === id);
  if (idx === -1) throw new Error('NOT_FOUND');

  const updated = sanitizeEntry({
    ...list[idx],
    ...updates,
    id: list[idx].id,
    createdAtMs: list[idx].createdAtMs,
    source: list[idx].source,
    rawTranscript: list[idx].rawTranscript,
    updatedAtMs: Date.now()
  });
  if (!updated) throw new Error('INVALID_ENTRY');
  list[idx] = updated;
  writeAll(list);
  return updated;
}

export function deleteEntry(id) {
  const list = readAll();
  const removed = list.find((item) => item.id === id) || null;
  const next = list.filter((item) => item.id !== id);
  writeAll(next);
  return removed;
}

export function exportBackupObject() {
  return {
    app: 'bolokhata',
    version: 1,
    exportedAt: new Date().toISOString(),
    entries: readAll()
  };
}

export function importBackupObject(payload) {
  const incomingRaw = Array.isArray(payload) ? payload : payload?.entries;
  if (!Array.isArray(incomingRaw)) {
    throw new Error('INVALID_BACKUP');
  }
  const existing = readAll();
  const map = new Map(existing.map((e) => [e.id, e]));
  let added = 0;

  for (const raw of incomingRaw) {
    const clean = sanitizeEntry(raw);
    if (!clean) continue;
    if (!map.has(clean.id)) {
      map.set(clean.id, clean);
      added += 1;
    }
  }

  const merged = [...map.values()];
  writeAll(merged);
  return { added, total: merged.length };
}

export function loadPrefs() {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return { currency: 'INR', lang: 'bn-IN', autoSave: false };
    const p = JSON.parse(raw);
    return {
      currency: p.currency === 'BDT' ? 'BDT' : 'INR',
      lang: ['bn-IN', 'bn-BD', 'en-IN'].includes(p.lang) ? p.lang : 'bn-IN',
      autoSave: Boolean(p.autoSave)
    };
  } catch {
    return { currency: 'INR', lang: 'bn-IN', autoSave: false };
  }
}

export function savePrefs(prefs) {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify({
      currency: prefs.currency === 'BDT' ? 'BDT' : 'INR',
      lang: ['bn-IN', 'bn-BD', 'en-IN'].includes(prefs.lang) ? prefs.lang : 'bn-IN',
      autoSave: Boolean(prefs.autoSave)
    }));
  } catch {
    // Ignore storage quota errors for non-critical prefs
  }
}

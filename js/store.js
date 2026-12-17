/**
 * 앱 상태 + 데이터 액세스
 * - 기본: LocalStorage(오프라인 데모)
 * - 설정에 Supabase URL/Key가 있으면: 실시간 동기화 모드
 */
import { APP_CONFIG } from '../config.js';
import { LocalAdapter } from './adapters/local.js';
import { SupabaseAdapter } from './adapters/supabase.js';
import { todayISO, addDays, addMonths, uid, toast, fmtMD } from './util.js';

export const TABLES = ['shopping_items', 'todos', 'events', 'notes'];
const CONFIG_KEY = 'couple-note:config:v1';
const listeners = new Set();

export const state = {
  config: { ...APP_CONFIG },
  mode: 'local',          // 'local' | 'supabase'
  status: 'offline',      // 'offline' | 'connecting' | 'online' | 'error'
  statusMessage: '',
  adapter: null,
  data: { shopping_items: [], todos: [], events: [], notes: [] },
  loading: true,
  lastSync: null,
  realtimeStatus: ''
};

/* ---------------- 구독 ---------------- */
export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function notify() {
  listeners.forEach((fn) => {
    try { fn(state); } catch (err) { console.error(err); }
  });
}

/* ---------------- 설정 ---------------- */
function readSaved() {
  try { return JSON.parse(localStorage.getItem(CONFIG_KEY) || '{}') || {}; } catch { return {}; }
}

function writeSaved(patch) {
  const next = { ...readSaved(), ...patch };
  try { localStorage.setItem(CONFIG_KEY, JSON.stringify(next)); } catch { /* noop */ }
  return next;
}

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function generateRoomCode() {
  let s = '';
  for (let i = 0; i < 8; i++) s += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  return `${s.slice(0, 4)}-${s.slice(4)}`;
}

export function loadConfig() {
  const saved = readSaved();
  const cfg = { ...APP_CONFIG, ...saved };
  if (!cfg.roomCode) {
    cfg.roomCode = generateRoomCode();
    writeSaved({ roomCode: cfg.roomCode });
  }
  state.config = cfg;
  return cfg;
}

export function saveConfig(patch) {
  const saved = writeSaved(patch);
  state.config = { ...APP_CONFIG, ...saved };
  notify();
  return state.config;
}

export function configReady() {
  return Boolean(state.config.supabaseUrl && state.config.supabaseAnonKey);
}

/* ---------------- 연결 ---------------- */
export async function connect() {
  const cfg = state.config;
  const useSupabase = Boolean(cfg.supabaseUrl && cfg.supabaseAnonKey);

  if (state.adapter?.destroy) state.adapter.destroy();
  state.mode = useSupabase ? 'supabase' : 'local';
  state.status = useSupabase ? 'connecting' : 'offline';
  state.statusMessage = useSupabase ? 'Supabase에 연결하는 중…' : '오프라인 데모 · 이 기기에만 저장';
  notify();

  try {
    if (useSupabase) {
      state.adapter = await SupabaseAdapter.create({
        url: cfg.supabaseUrl,
        key: cfg.supabaseAnonKey,
        room: cfg.roomCode,
        cdn: cfg.supabaseCdn
      });
      const all = await state.adapter.listAll();
      applyAll(all);
      state.status = 'online';
      state.statusMessage = 'Supabase 실시간 동기화 중';
      state.adapter.subscribe(handleRemote, (status, err) => {
        state.realtimeStatus = err ? `realtime: ${err.message || err}` : status;
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          state.status = 'error';
          state.statusMessage = '실시간 연결이 끊겼어요. 새로고침해 주세요.';
        } else if (status === 'SUBSCRIBED') {
          state.status = 'online';
          state.statusMessage = 'Supabase 실시간 동기화 중';
        }
        notify();
      });
    } else {
      state.adapter = new LocalAdapter({
        room: cfg.roomCode,
        seed: cfg.seedDemoData,
        appConfig: cfg
      });
      applyAll(await state.adapter.listAll());
      state.status = 'offline';
      state.statusMessage = '오프라인 데모 · 이 기기에만 저장';
      state.adapter.subscribe(handleRemote);
    }
    state.lastSync = new Date();
    state.loading = false;
  } catch (err) {
    console.error('[connect]', err);
    state.status = 'error';
    state.statusMessage = `연결 실패: ${err.message || err}`;
    // 실패해도 앱은 열려야 하므로 데모 모드로 대체
    state.mode = 'local';
    state.adapter = new LocalAdapter({ room: cfg.roomCode, seed: cfg.seedDemoData, appConfig: cfg });
    applyAll(await state.adapter.listAll());
    state.loading = false;
  }
  notify();
}

export async function reconnect() {
  await connect();
}

function applyAll(all) {
  TABLES.forEach((t) => {
    state.data[t] = Array.isArray(all?.[t]) ? all[t] : [];
  });
}

function handleRemote(change) {
  if (!change) return;
  if (change.type === 'refresh') {
    state.adapter?.listAll?.().then((all) => {
      applyAll(all);
      state.lastSync = new Date();
      notify();
    });
    return;
  }
  const { table, row, old } = change;
  if (!table || !state.data[table]) return;

  if (change.type === 'INSERT' && row) {
    if (!state.data[table].some((r) => r.id === row.id)) state.data[table].push(row);
  } else if (change.type === 'UPDATE' && row) {
    const i = state.data[table].findIndex((r) => r.id === row.id);
    if (i >= 0) state.data[table][i] = { ...state.data[table][i], ...row };
    else state.data[table].push(row);
  } else if (change.type === 'DELETE' && old) {
    state.data[table] = state.data[table].filter((r) => r.id !== old.id);
  }
  state.lastSync = new Date();
  notify();
}

/* ---------------- CRUD ---------------- */
export function items(table) {
  return state.data[table] || [];
}

export async function addItem(table, data) {
  if (!state.adapter) throw new Error('저장소가 준비되지 않았습니다.');
  const now = new Date().toISOString();
  const row = {
    id: `temp_${uid()}`,
    room_code: state.config.roomCode,
    created_at: now,
    updated_at: now,
    created_by: state.config.userName,
    ...data
  };
  state.data[table].push(row);
  notify();

  try {
    const saved = await insertRow(table, row);
    const i = state.data[table].findIndex((r) => r.id === row.id);
    if (i >= 0) {
      if (saved) state.data[table][i] = saved;
    } else if (saved && !state.data[table].some((r) => r.id === saved.id)) {
      state.data[table].push(saved);
    }
    notify();
    return saved || row;
  } catch (err) {
    state.data[table] = state.data[table].filter((r) => r.id !== row.id);
    notify();
    toast('저장하지 못했어요. 연결을 확인한 뒤 다시 시도해 주세요');
    throw err;
  }
}

/* 모바일에서 순간적으로 끊기는 경우가 있어 서버 저장은 한 번만 더 시도합니다. */
async function insertRow(table, row) {
  try {
    return await state.adapter.insert(table, row);
  } catch (err) {
    if (state.mode !== 'supabase') throw err;
    console.warn('[insert] 재시도', err);
    await new Promise((resolve) => setTimeout(resolve, 800));
    return state.adapter.insert(table, row);
  }
}

export async function updateItem(table, id, patch) {
  const list = state.data[table];
  const i = list.findIndex((r) => r.id === id);
  const prev = i >= 0 ? { ...list[i] } : null;
  if (i >= 0) {
    list[i] = { ...list[i], ...patch, updated_at: new Date().toISOString() };
    notify();
  }
  try {
    const saved = await state.adapter.update(table, id, patch);
    if (saved && i >= 0) list[i] = { ...list[i], ...saved };
    notify();
    return saved;
  } catch (err) {
    if (prev && i >= 0) { list[i] = prev; notify(); }
    toast('변경을 저장하지 못했어요');
    throw err;
  }
}

export async function removeItem(table, id) {
  const list = state.data[table];
  const i = list.findIndex((r) => r.id === id);
  const prev = i >= 0 ? list[i] : null;
  if (i >= 0) { list.splice(i, 1); notify(); }
  try {
    await state.adapter.remove(table, id);
  } catch (err) {
    if (prev) { list.push(prev); notify(); }
    toast('삭제하지 못했어요');
    throw err;
  }
}

/* ---------------- 도메인 액션 ---------------- */
export async function toggleShopping(id) {
  const item = state.data.shopping_items.find((r) => r.id === id);
  if (!item) return;
  const done = !item.done;
  await updateItem('shopping_items', id, { done, done_at: done ? new Date().toISOString() : null });
}

export async function toggleTodo(id) {
  const t = state.data.todos.find((r) => r.id === id);
  if (!t) return;
  const done = !t.done;
  await updateItem('todos', id, { done, done_at: done ? new Date().toISOString() : null });

  if (done && t.repeat && t.repeat !== 'none' && t.due_date) {
    const next = nextRepeatDate(t.due_date, t.repeat);
    await addItem('todos', {
      title: t.title,
      memo: t.memo || '',
      assignee: t.assignee || '',
      due_date: next,
      repeat: t.repeat,
      done: false,
      done_at: null,
      created_by: t.created_by
    });
    toast(`다음 반복 일정을 만들었어요 · ${fmtMD(next)}`, { icon: '🔁' });
  }
}

export function nextRepeatDate(iso, repeat) {
  if (repeat === 'daily') return addDays(iso, 1);
  if (repeat === 'weekly') return addDays(iso, 7);
  if (repeat === 'monthly') return addMonths(iso, 1);
  if (repeat === 'yearly') return addMonths(iso, 12);
  return iso;
}

export function repeatLabel(repeat) {
  return { daily: '매일', weekly: '매주', monthly: '매월', yearly: '매년' }[repeat] || '';
}

/* ---------------- 통계 ---------------- */
export function stats() {
  const today = todayISO();
  const shoppingLeft = state.data.shopping_items.filter((i) => !i.done).length;
  const todosDue = state.data.todos.filter((t) => !t.done && t.due_date && t.due_date <= today).length;
  const todosOpen = state.data.todos.filter((t) => !t.done).length;
  return { shoppingLeft, todosDue, todosOpen };
}

/* ---------------- 데이터 내보내기 / 가져오기 ---------------- */
export function exportData() {
  return JSON.stringify({
    app: '우리 노트',
    version: 1,
    exportedAt: new Date().toISOString(),
    roomCode: state.config.roomCode,
    data: state.data
  }, null, 2);
}

export async function importData(json) {
  let parsed;
  try { parsed = JSON.parse(json); } catch { throw new Error('JSON 형식이 아니에요.'); }
  const data = parsed?.data;
  if (!data || typeof data !== 'object') throw new Error('우리 노트 백업 파일이 아니에요.');
  const next = { shopping_items: [], todos: [], events: [], notes: [] };
  TABLES.forEach((t) => { if (Array.isArray(data[t])) next[t] = data[t]; });

  if (state.mode === 'supabase') {
    // 서버 모드에서는 기존 데이터에 추가
    for (const t of TABLES) {
      for (const row of next[t]) {
        const { id, room_code, created_at, updated_at, ...rest } = row;
        await addItem(t, rest);
      }
    }
    return { count: TABLES.reduce((n, t) => n + next[t].length, 0) };
  }

  await state.adapter.replaceAll?.(next);
  applyAll(await state.adapter.listAll());
  notify();
  return { count: TABLES.reduce((n, t) => n + next[t].length, 0) };
}

export async function resetData() {
  if (state.mode === 'supabase') {
    for (const t of TABLES) {
      for (const row of [...state.data[t]]) {
        await removeItem(t, row.id);
      }
    }
    return;
  }
  await state.adapter.replaceAll?.({ shopping_items: [], todos: [], events: [], notes: [] });
  applyAll(await state.adapter.listAll());
  notify();
}

/* ---------------- 초기화 ---------------- */
export async function initStore() {
  loadConfig();
  await connect();
}

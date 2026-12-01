/**
 * LocalStorage 어댑터 (오프라인 데모 모드)
 * - 같은 방 코드를 쓰는 이 기기의 데이터만 저장합니다.
 * - 같은 브라우저의 다른 탭과는 storage 이벤트로 동기화됩니다.
 */
import { seedData } from '../seed.js';
import { uid } from '../util.js';

const TABLES = ['shopping_items', 'todos', 'events', 'notes'];
const dataKey = (room) => `couple-note:data:v1:${room}`;
const seedKey = (room) => `couple-note:seeded:v1:${room}`;

const emptyData = () => ({ shopping_items: [], todos: [], events: [], notes: [] });

function clone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

export class LocalAdapter {
  constructor({ room, seed = true, appConfig }) {
    this.kind = 'local';
    this.room = room;
    this.seed = seed;
    this.appConfig = appConfig;
    this.data = this._load();
    this._onStorage = null;
  }

  _load() {
    let raw = null;
    try { raw = JSON.parse(localStorage.getItem(dataKey(this.room)) || 'null'); } catch { raw = null; }

    if (!raw) {
      const alreadySeeded = localStorage.getItem(seedKey(this.room)) === '1';
      raw = this.seed && !alreadySeeded ? seedData(this.appConfig) : emptyData();
      TABLES.forEach((t) => { if (!Array.isArray(raw[t])) raw[t] = []; });
      this._persist(raw);
      localStorage.setItem(seedKey(this.room), '1');
    }
    TABLES.forEach((t) => { if (!Array.isArray(raw[t])) raw[t] = []; });
    return raw;
  }

  _persist(data = this.data) {
    try {
      localStorage.setItem(dataKey(this.room), JSON.stringify(data));
    } catch (err) {
      console.warn('저장 실패', err);
    }
  }

  async listAll() {
    return clone(this.data);
  }

  async insert(table, row) {
    const saved = {
      ...clone(row),
      id: row.id && !String(row.id).startsWith('temp_') ? row.id : uid(),
      created_at: row.created_at || new Date().toISOString(),
      updated_at: new Date().toISOString()
    };
    this.data[table].push(saved);
    this._persist();
    return clone(saved);
  }

  async update(table, id, patch) {
    const list = this.data[table] || [];
    const i = list.findIndex((r) => r.id === id);
    if (i < 0) return null;
    list[i] = { ...list[i], ...clone(patch), updated_at: new Date().toISOString() };
    this._persist();
    return clone(list[i]);
  }

  async remove(table, id) {
    this.data[table] = (this.data[table] || []).filter((r) => r.id !== id);
    this._persist();
    return true;
  }

  async replaceAll(data) {
    TABLES.forEach((t) => {
      this.data[t] = Array.isArray(data?.[t]) ? clone(data[t]) : [];
    });
    this._persist();
    return true;
  }

  subscribe(onChange) {
    this._onStorage = (e) => {
      if (e.key !== dataKey(this.room)) return;
      this.data = this._load();
      onChange({ type: 'refresh' });
    };
    window.addEventListener('storage', this._onStorage);
  }

  destroy() {
    if (this._onStorage) window.removeEventListener('storage', this._onStorage);
  }

  async ping() {
    return { ok: true, message: '오프라인 데모 모드 (이 기기의 브라우저에 저장)' };
  }
}

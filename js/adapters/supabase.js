/**
 * Supabase 어댑터 (실시간 동기화)
 * - REST: supabase-js (모든 요청에 x-room-code 헤더를 붙여 RLS 로 방을 구분)
 * - Realtime: postgres_changes 구독 (room_code 필터)
 */
const TABLES = ['shopping_items', 'todos', 'events', 'notes'];

export class SupabaseAdapter {
  constructor({ client, room }) {
    this.kind = 'supabase';
    this.client = client;
    this.room = room;
    this.channel = null;
  }

  static async create({ url, key, room, cdn }) {
    if (!url || !key) throw new Error('Supabase URL과 anon key가 필요합니다.');
    const mod = await import(/* webpackIgnore: true */ cdn);
    const createClient = mod.createClient || mod.default?.createClient;
    if (!createClient) throw new Error('Supabase 라이브러리를 불러오지 못했습니다.');

    const client = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { 'x-room-code': room } }
    });

    return new SupabaseAdapter({ client, room });
  }

  async listAll() {
    const out = {};
    for (const table of TABLES) {
      const { data, error } = await this.client
        .from(table)
        .select('*')
        .eq('room_code', this.room)
        .order('created_at', { ascending: true });
      if (error) throw new Error(`${table}: ${error.message}`);
      out[table] = data || [];
    }
    return out;
  }

  async insert(table, row) {
    const payload = { ...row };
    delete payload.id;
    payload.room_code = this.room;
    const { data, error } = await this.client.from(table).insert(payload).select().single();
    if (error) throw new Error(error.message);
    return data;
  }

  async update(table, id, patch) {
    const payload = { ...patch };
    delete payload.id;
    delete payload.room_code;
    payload.updated_at = new Date().toISOString();
    const { data, error } = await this.client
      .from(table).update(payload).eq('id', id).eq('room_code', this.room).select().single();
    if (error) throw new Error(error.message);
    return data;
  }

  async remove(table, id) {
    const { error } = await this.client.from(table).delete().eq('id', id).eq('room_code', this.room);
    if (error) throw new Error(error.message);
    return true;
  }

  subscribe(onChange, onStatus) {
    const channel = this.client.channel(`room:${this.room}`, {
      config: { broadcast: { self: false } }
    });

    TABLES.forEach((table) => {
      channel.on(
        'postgres_changes',
        { event: '*', schema: 'public', table, filter: `room_code=eq.${this.room}` },
        (payload) => {
          onChange({
            type: payload.eventType,
            table: payload.table || table,
            row: payload.new,
            old: payload.old
          });
        }
      );
    });

    channel.subscribe((status, err) => {
      onStatus?.(status, err);
    });

    this.channel = channel;
    return channel;
  }

  async ping() {
    const { error } = await this.client.from('shopping_items').select('id').limit(1);
    if (error) return { ok: false, message: error.message };
    return { ok: true, message: 'Supabase 연결됨 (실시간 동기화 준비 완료)' };
  }

  destroy() {
    try {
      if (this.channel) this.client.removeChannel(this.channel);
    } catch { /* noop */ }
  }
}

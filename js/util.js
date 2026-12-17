/* 공용 유틸리티 */

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

export function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function uid() {
  return 'loc_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}

/* ---------- 날짜 ---------- */
export function pad2(n) { return String(n).padStart(2, '0'); }

export function toISO(d = new Date()) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function parseISO(iso) {
  if (!iso) return null;
  const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
}

export function todayISO() { return toISO(new Date()); }

export function addDays(iso, n) {
  const d = parseISO(iso) || new Date();
  d.setDate(d.getDate() + n);
  return toISO(d);
}

export function addMonths(iso, n) {
  const d = parseISO(iso) || new Date();
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + n);
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, last));
  return toISO(d);
}

export function diffDays(fromISO, toISOStr) {
  const a = parseISO(fromISO), b = parseISO(toISOStr);
  if (!a || !b) return 0;
  return Math.round((b - a) / 86400000);
}

const WD = ['일', '월', '화', '수', '목', '금', '토'];
export function weekdayKo(iso) {
  const d = parseISO(iso);
  return d ? WD[d.getDay()] : '';
}
export function weekdayIndex(iso) {
  const d = parseISO(iso);
  return d ? d.getDay() : 0;
}

export function fmtMD(iso) {
  const d = parseISO(iso);
  return d ? `${d.getMonth() + 1}월 ${d.getDate()}일` : '';
}
export function fmtYMD(iso) {
  const d = parseISO(iso);
  return d ? `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일` : '';
}
export function fmtShort(iso) {
  const d = parseISO(iso);
  return d ? `${d.getMonth() + 1}.${d.getDate()}` : '';
}

/** 기한 표시: {text, cls} */
export function dueInfo(iso, done) {
  if (!iso) return { text: '기한 없음', cls: '' };
  const diff = diffDays(todayISO(), iso);
  if (done) return { text: fmtMD(iso), cls: '' };
  if (diff < 0) return { text: `${-diff}일 지남`, cls: 'overdue' };
  if (diff === 0) return { text: '오늘', cls: 'today' };
  if (diff === 1) return { text: '내일', cls: 'today' };
  if (diff <= 7) return { text: `D-${diff}`, cls: 'soon' };
  return { text: fmtMD(iso), cls: '' };
}

export function timeAgo(ts) {
  if (!ts) return '';
  const t = new Date(ts).getTime();
  if (Number.isNaN(t)) return '';
  const diff = Math.max(0, Date.now() - t);
  const min = Math.floor(diff / 60000);
  if (min < 1) return '방금';
  if (min < 60) return `${min}분 전`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}시간 전`;
  const day = Math.floor(hr / 24);
  if (day < 7) return `${day}일 전`;
  const d = new Date(ts);
  return `${d.getMonth() + 1}월 ${d.getDate()}일`;
}

/* ---------- 사람 ---------- */
export function initials(name) {
  const n = String(name || '').trim();
  if (!n) return '?';
  return n.slice(0, 1);
}

export function avatarClass(name, config) {
  if (!name) return '';
  if (name === config?.userName) return 'me';
  if (name === config?.partnerName) return 'partner';
  return '';
}

export function avatarHTML(name, config, cls = '') {
  if (!name) return '';
  const c = name === '함께' ? 'both' : avatarClass(name, config);
  return `<span class="avatar sm ${c} ${cls}" title="${esc(name)}" aria-label="${esc(name)}">${esc(initials(name))}</span>`;
}

export function personHTML(name, config) {
  if (!name) return '';
  return `<span class="person">${avatarHTML(name, config)}${esc(name)}</span>`;
}

/* ---------- 토스트 ---------- */
export function toast(message, { icon = '' } = {}) {
  const root = document.getElementById('toast-root');
  if (!root) return;
  const el = document.createElement('div');
  el.className = 'toast';
  el.innerHTML = `${icon ? `<span>${icon}</span>` : ''}<span>${esc(message)}</span>`;
  root.appendChild(el);
  setTimeout(() => {
    el.classList.add('out');
    setTimeout(() => el.remove(), 220);
  }, 2200);
}

/* ---------- 바텀시트 ---------- */
const openSheets = [];

export function openSheet({ title = '', body = '', footer = '', onMount, onClose, dismissible = true }) {
  const root = document.getElementById('sheet-root');
  const overlay = document.createElement('div');
  overlay.className = 'sheet-overlay';
  overlay.innerHTML = `
    <div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="sheet-grab"></div>
      <div class="sheet-head">
        <h2 class="sheet-title">${esc(title)}</h2>
        <button class="icon-round" type="button" data-sheet-close aria-label="닫기">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>
        </button>
      </div>
      <div class="sheet-body"></div>
      ${footer ? '<div class="sheet-foot"></div>' : ''}
    </div>`;

  const bodyEl = overlay.querySelector('.sheet-body');
  if (typeof body === 'string') bodyEl.innerHTML = body;
  else if (body instanceof Node) bodyEl.appendChild(body);

  let footerEl = null;
  if (footer) {
    footerEl = overlay.querySelector('.sheet-foot');
    if (typeof footer === 'string') footerEl.innerHTML = footer;
    else footerEl.appendChild(footer);
    // 모바일에서 키보드가 열린 채 저장을 누를 때
    // 첫 탭이 키보드만 닫으며 클릭이 사라지는 문제를 막습니다.
    // (버튼에서 포커스를 빼앗지 않아 화면이 밀리지 않고 click 은 그대로 들어옵니다)
    footerEl.addEventListener('pointerdown', (e) => {
      if (e.target.closest?.('button')) e.preventDefault();
    });
  }

  let closed = false;
  function close() {
    if (closed) return;
    closed = true;
    overlay.classList.add('closing');
    document.removeEventListener('keydown', onKey);
    document.body.style.overflow = '';
    const i = openSheets.indexOf(handle);
    if (i >= 0) openSheets.splice(i, 1);
    setTimeout(() => overlay.remove(), 190);
    onClose?.();
  }
  function onKey(e) { if (e.key === 'Escape' && dismissible) close(); }

  overlay.addEventListener('click', (e) => {
    if (e.target === overlay && dismissible) close();
  });
  overlay.querySelector('[data-sheet-close]').addEventListener('click', close);
  document.addEventListener('keydown', onKey);
  document.body.style.overflow = 'hidden';
  root.appendChild(overlay);

  const handle = { close, body: bodyEl, footer: footerEl, overlay };
  openSheets.push(handle);
  onMount?.(handle);
  return handle;
}

export function confirmSheet({ title = '확인', message = '', okText = '삭제', cancelText = '취소', danger = true }) {
  return new Promise((resolve) => {
    const overlay = document.createElement('div');
    overlay.className = 'sheet-overlay';
    overlay.style.zIndex = '150';
    overlay.innerHTML = `
      <div class="sheet" role="alertdialog" aria-modal="true" style="max-width:420px">
        <div class="sheet-grab"></div>
        <div class="sheet-head"><h2 class="sheet-title">${esc(title)}</h2></div>
        <div class="sheet-body"><p style="font-size:13.5px;line-height:1.6;color:var(--text-soft)">${esc(message)}</p></div>
        <div class="sheet-foot">
          <button class="btn" type="button" data-no>${esc(cancelText)}</button>
          <button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" type="button" data-yes>${esc(okText)}</button>
        </div>
      </div>`;
    const done = (v) => {
      overlay.classList.add('closing');
      setTimeout(() => overlay.remove(), 190);
      resolve(v);
    };
    overlay.querySelector('[data-no]').addEventListener('click', () => done(false));
    overlay.querySelector('[data-yes]').addEventListener('click', () => done(true));
    overlay.addEventListener('click', (e) => { if (e.target === overlay) done(false); });
    document.getElementById('sheet-root').appendChild(overlay);
  });
}

/* ---------- 기타 ---------- */
export function haptic(ms = 8) {
  try { navigator.vibrate?.(ms); } catch { /* noop */ }
}

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      return true;
    } catch { return false; }
  }
}

export function debounce(fn, ms = 200) {
  let t;
  return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
}

/* 앱 진입점 */
import { initStore, state, subscribe, stats } from './store.js';
import { renderShopping } from './views/shopping.js';
import { renderTodos } from './views/todos.js';
import { renderCalendar } from './views/calendar.js';
import { renderNotes } from './views/notes.js';
import { openSettings } from './views/settings.js';

const ROUTES = {
  shopping: renderShopping,
  todos: renderTodos,
  calendar: renderCalendar,
  notes: renderNotes
};

const TAB_LABEL = { shopping: '장보기', todos: '할 일', calendar: '달력', notes: '메모' };

let route = readRoute();
let scheduled = false;

function readRoute() {
  const h = location.hash.replace(/^#\/?/, '');
  return ROUTES[h] ? h : 'shopping';
}

function scheduleRender() {
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(() => {
    scheduled = false;
    render();
  });
}

function render() {
  const view = document.getElementById('view');
  if (!view) return;

  if (state.loading) {
    view.innerHTML = `
      <div class="empty" style="padding-top:64px">
        <span class="emoji">🧺</span>
        <span class="t">우리 노트를 준비하고 있어요</span>
      </div>`;
    updateChrome();
    return;
  }

  const scroller = document.scrollingElement || document.documentElement;
  const y = scroller.scrollTop;
  const active = document.activeElement;
  const focusKey = active?.dataset?.focusKey;
  let caret = null;
  if (focusKey) {
    try { caret = active.selectionStart; } catch { caret = null; }
  }

  const page = ROUTES[route]();
  view.replaceChildren(page);

  scroller.scrollTop = y;
  if (focusKey) {
    const next = view.querySelector(`[data-focus-key="${focusKey}"]`);
    if (next) {
      next.focus({ preventScroll: true });
      if (caret != null) {
        try { next.setSelectionRange(caret, caret); } catch { /* noop */ }
      }
    }
  }
  updateChrome();
  document.title = `${TAB_LABEL[route]} · 우리 노트`;
}

function updateChrome() {
  // 탭
  document.querySelectorAll('.tab').forEach((tab) => {
    const active = tab.dataset.route === route;
    tab.classList.toggle('active', active);
    tab.setAttribute('aria-current', active ? 'page' : 'false');
  });

  // 배지
  const s = stats();
  setBadge('shopping', s.shoppingLeft);
  setBadge('todos', s.todosDue);
  setBadge('notes', 0);

  // 헤더
  const sub = document.getElementById('header-sub');
  if (sub) {
    const cfg = state.config;
    const who = cfg.partnerName ? `${cfg.userName} · ${cfg.partnerName}` : cfg.userName;
    sub.textContent = `${who} 함께 쓰는 중`;
  }

  // 연결 상태
  const pill = document.getElementById('sync-pill');
  const dotLabel = document.getElementById('sync-label');
  if (pill && dotLabel) {
    const map = {
      online: { mode: 'online', text: '실시간' },
      connecting: { mode: 'connecting', text: '연결 중' },
      error: { mode: 'error', text: '오류' },
      offline: { mode: 'offline', text: '데모' }
    };
    const m = map[state.status] || map.offline;
    pill.dataset.mode = m.mode;
    dotLabel.textContent = m.text;
    pill.title = state.statusMessage || '';
    pill.setAttribute('aria-label', `연결 상태: ${m.text}. ${state.statusMessage || ''}`);
  }
}

function setBadge(name, count) {
  const el = document.querySelector(`[data-badge="${name}"]`);
  if (!el) return;
  if (count > 0) {
    el.hidden = false;
    el.textContent = count > 99 ? '99+' : String(count);
  } else {
    el.hidden = true;
  }
}

/* ---------- 시작 ---------- */
function bindUI() {
  document.querySelectorAll('.tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      const next = tab.dataset.route;
      if (!ROUTES[next] || next === route) return;
      route = next;
      history.replaceState(null, '', `#${next}`);
      window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
      render();
    });
  });

  document.getElementById('btn-settings')?.addEventListener('click', () => openSettings());

  document.getElementById('sync-pill')?.addEventListener('click', () => {
    if (state.status === 'offline' || state.status === 'error') openSettings();
  });

  window.addEventListener('hashchange', () => {
    const next = readRoute();
    if (next !== route) { route = next; render(); }
  });
}

async function boot() {
  bindUI();
  subscribe(scheduleRender);
  render();
  await initStore();
  render();

  // 해시로 진입한 경우 탭 표시 동기화
  document.title = `${TAB_LABEL[route]} · 우리 노트`;

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch((err) => console.warn('SW 등록 실패', err));
    });
  }
}

boot();

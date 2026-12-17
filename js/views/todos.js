/* 할 일 탭 */
import { state, items, addItem, updateItem, removeItem, toggleTodo, repeatLabel } from '../store.js';
import {
  esc, toast, openSheet, confirmSheet, todayISO, addDays, diffDays, fmtMD,
  weekdayKo, dueInfo, avatarHTML, haptic
} from '../util.js';

let filter = 'all';
let showDone = true;

const FILTERS = [
  { key: 'all', label: '전체' },
  { key: 'mine', label: '내 것' },
  { key: 'open', label: '미완료' },
  { key: 'done', label: '완료' }
];

const GROUPS = [
  { key: 'overdue', label: '기한 지남', emoji: '⏰' },
  { key: 'today', label: '오늘', emoji: '☀️' },
  { key: 'week', label: '이번 주', emoji: '📌' },
  { key: 'later', label: '그 이후', emoji: '🗓️' },
  { key: 'nodate', label: '기한 없음', emoji: '📥' }
];

function bucketOf(t, today) {
  if (t.done) return 'done';
  if (!t.due_date) return 'nodate';
  const d = diffDays(today, t.due_date);
  if (d < 0) return 'overdue';
  if (d === 0) return 'today';
  if (d <= 7) return 'week';
  return 'later';
}

function assigneeChip(name) {
  if (!name) return '';
  return `<span class="assignee">${avatarHTML(name, state.config)}${esc(name)}</span>`;
}

function todoHTML(t) {
  const due = t.due_date ? dueInfo(t.due_date, t.done) : null;
  const rep = repeatLabel(t.repeat);
  return `
    <div class="item todo-item ${t.done ? 'done' : ''}" data-id="${esc(t.id)}">
      <button class="check ${t.done ? 'on' : ''}" type="button" data-act="toggle" aria-label="${t.done ? '완료 취소' : '완료'}" aria-pressed="${t.done}">
        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.2 4.2L19 7"/></svg>
      </button>
      <div class="item-main" data-act="edit">
        <div class="todo-title">${esc(t.title)}</div>
        <div class="item-meta">
          ${assigneeChip(t.assignee)}
          ${due ? `<span class="due ${due.cls}">${esc(due.text)}</span>` : ''}
          ${rep ? `<span class="repeat-tag">🔁 ${rep}</span>` : ''}
          ${t.memo ? `<span class="item-note">${esc(t.memo)}</span>` : ''}
        </div>
      </div>
    </div>`;
}

export function renderTodos() {
  const wrap = document.createElement('div');
  wrap.className = 'page';

  const today = todayISO();
  const all = items('todos');
  const me = state.config.userName;

  let list = all.slice();
  if (filter === 'mine') list = list.filter((t) => t.assignee === me || t.created_by === me);
  else if (filter === 'open') list = list.filter((t) => !t.done);
  else if (filter === 'done') list = list.filter((t) => t.done);

  const openAll = all.filter((t) => !t.done);
  const dueToday = openAll.filter((t) => t.due_date && t.due_date <= today).length;

  const buckets = new Map();
  list.forEach((t) => {
    const b = bucketOf(t, today);
    if (!buckets.has(b)) buckets.set(b, []);
    buckets.get(b).push(t);
  });
  // 정렬: 기한 빠른 순, 기한 없음은 최근 생성 순
  buckets.forEach((arr, key) => {
    arr.sort((a, b) => {
      if (key === 'done') return String(b.done_at || b.updated_at || '').localeCompare(String(a.done_at || a.updated_at || ''));
      if (a.due_date && b.due_date) return a.due_date.localeCompare(b.due_date) || String(b.created_at).localeCompare(String(a.created_at));
      return String(b.created_at || '').localeCompare(String(a.created_at || ''));
    });
  });

  const counts = {
    all: all.length,
    mine: all.filter((t) => t.assignee === me || t.created_by === me).length,
    open: openAll.length,
    done: all.filter((t) => t.done).length
  };

  const groupKeys = filter === 'done' ? ['done'] : GROUPS.map((g) => g.key).filter((k) => buckets.has(k));
  const showDoneGroup = filter !== 'done' && buckets.has('done');

  wrap.innerHTML = `
    <div class="page-head">
      <div>
        <h2 class="page-title">할 일</h2>
        <p class="page-sub">${openAll.length}개 남음${dueToday ? ` · 오늘까지 <b>${dueToday}개</b>` : ''}</p>
      </div>
      <button class="btn btn-sm btn-primary" type="button" data-act="add">+ 할 일</button>
    </div>

    <div class="chips">
      ${FILTERS.map((f) => `<button class="chip ${filter === f.key ? 'active' : ''}" type="button" data-filter="${f.key}">${f.label} <span class="chip-count">${counts[f.key]}</span></button>`).join('')}
    </div>

    ${list.length === 0 ? `
      <div class="empty">
        <span class="emoji">✅</span>
        <span class="t">${filter === 'done' ? '완료한 일이 아직 없어요' : '할 일이 없어요'}</span>
        <span class="s">오른쪽 위 <b>+ 할 일</b> 로<br/>함께 할 일을 적어보세요.</span>
      </div>` : ''}

    ${groupKeys.map((key) => {
      const g = GROUPS.find((x) => x.key === key) || { key: 'done', label: '완료', emoji: '✔️' };
      const arr = buckets.get(key) || [];
      return `
        <div class="group">
          <div class="section-title" style="padding:0 3px 6px">
            <span>${g.emoji}</span><span>${g.label}</span><span class="count">${arr.length}</span>
          </div>
          <div class="group-body">${arr.map(todoHTML).join('')}</div>
        </div>`;
    }).join('')}

    ${showDoneGroup ? `
      <div class="done-head">
        <button class="btn btn-sm btn-ghost" type="button" data-act="toggle-done" style="padding:0 4px">
          ${showDone ? '▾' : '▸'} 완료 ${buckets.get('done').length}개
        </button>
        <span class="line"></span>
      </div>
      ${showDone ? `<div class="group-body">${(buckets.get('done') || []).map(todoHTML).join('')}</div>` : ''}
    ` : ''}
  `;

  wrap.addEventListener('click', async (e) => {
    const filterBtn = e.target.closest('[data-filter]');
    if (filterBtn) { filter = filterBtn.dataset.filter; rerender(wrap); return; }

    const btn = e.target.closest('[data-act]');
    if (!btn) return;

    if (btn.dataset.act === 'add') { openTodoSheet(null); return; }
    if (btn.dataset.act === 'toggle-done') { showDone = !showDone; rerender(wrap); return; }

    if (btn.dataset.act === 'toggle') {
      const id = btn.closest('.item')?.dataset.id;
      haptic();
      await toggleTodo(id);
      return;
    }
    if (btn.dataset.act === 'edit') {
      const id = btn.closest('.item')?.dataset.id;
      const t = items('todos').find((x) => x.id === id);
      if (t) openTodoSheet(t);
    }
  });

  return wrap;
}

function rerender(wrap) {
  const next = renderTodos();
  wrap.replaceWith(next);
}

/* ---- 할 일 추가/수정 시트 ---- */
export function openTodoSheet(todo) {
  const isNew = !todo;
  const cfg = state.config;
  const today = todayISO();
  const people = [
    { name: cfg.userName, label: '나' },
    { name: cfg.partnerName, label: cfg.partnerName },
    { name: '함께', label: '함께' },
    { name: '', label: '없음' }
  ];

  const body = document.createElement('div');
  body.style.cssText = 'display:flex;flex-direction:column;gap:13px';
  body.innerHTML = `
    <div class="field">
      <label>할 일</label>
      <input class="input" name="title" data-focus-key="todo-title" value="${esc(todo?.title || '')}" placeholder="예: 분리수거 내놓기" />
    </div>

    <div class="field">
      <label>담당</label>
      <div class="seg" data-seg="assignee">
        ${people.map((p) => `
          <button type="button" data-name="${esc(p.name)}" class="${(todo?.assignee ?? '') === p.name ? 'on' : ''}">
            ${p.name ? avatarHTML(p.name, cfg) : ''}${esc(p.label)}
          </button>`).join('')}
      </div>
    </div>

    <div class="field">
      <label>기한</label>
      <div class="chips" style="padding-bottom:6px">
        <button class="chip" type="button" data-quick="today">오늘</button>
        <button class="chip" type="button" data-quick="tomorrow">내일</button>
        <button class="chip" type="button" data-quick="weekend">이번 주말</button>
        <button class="chip" type="button" data-quick="week">+1주</button>
        <button class="chip" type="button" data-quick="none">없음</button>
      </div>
      <input class="input" type="date" name="due_date" value="${esc(todo?.due_date || '')}" />
    </div>

    <div class="form-row">
      <div class="field">
        <label>반복</label>
        <select class="select" name="repeat">
          <option value="none">반복 없음</option>
          <option value="daily">매일</option>
          <option value="weekly">매주</option>
          <option value="monthly">매월</option>
        </select>
      </div>
    </div>

    <div class="field">
      <label>메모</label>
      <textarea class="textarea" name="memo" placeholder="자세한 내용이나 참고할 점">${esc(todo?.memo || '')}</textarea>
    </div>
    ${todo ? `<p class="tiny muted">${esc(todo.created_by || '')} 님이 추가 · ${todo.done ? '완료됨' : '진행 중'}</p>` : ''}
  `;

  const footer = document.createElement('div');
  footer.style.cssText = 'display:flex;gap:8px;width:100%';
  footer.innerHTML = isNew
    ? `<button class="btn" type="button" data-cancel>취소</button><button class="btn btn-primary" type="button" data-save>추가</button>`
    : `<button class="btn btn-danger" type="button" data-del>삭제</button><button class="btn btn-primary" type="button" data-save>저장</button>`;

  const sheet = openSheet({ title: isNew ? '할 일 추가' : '할 일 수정', body, footer });

  setTimeout(() => body.querySelector('[name="title"]')?.focus(), 60);

  // 기본값
  const repeatSel = body.querySelector('[name="repeat"]');
  repeatSel.value = todo?.repeat || 'none';
  const dateInput = body.querySelector('[name="due_date"]');

  // 담당 선택
  let assignee = todo?.assignee ?? '';
  body.querySelector('[data-seg="assignee"]').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-name]');
    if (!b) return;
    assignee = b.dataset.name;
    body.querySelectorAll('[data-seg="assignee"] button').forEach((x) => x.classList.toggle('on', x === b));
  });

  // 빠른 날짜
  body.querySelectorAll('[data-quick]').forEach((b) => {
    b.addEventListener('click', () => {
      const q = b.dataset.quick;
      if (q === 'today') dateInput.value = today;
      else if (q === 'tomorrow') dateInput.value = addDays(today, 1);
      else if (q === 'weekend') {
        const dow = new Date().getDay();
        const add = dow === 0 ? 6 : 6 - dow;
        dateInput.value = addDays(today, add);
      } else if (q === 'week') dateInput.value = addDays(today, 7);
      else dateInput.value = '';
      body.querySelectorAll('[data-quick]').forEach((x) => x.classList.toggle('on', x === b));
    });
  });

  const saveBtn = footer.querySelector('[data-save]');

  async function save() {
    if (saveBtn.disabled) return;
    const title = body.querySelector('[name="title"]').value.trim();
    if (!title) { toast('할 일을 적어주세요'); return; }
    const payload = {
      title,
      assignee,
      due_date: dateInput.value || null,
      repeat: repeatSel.value,
      memo: body.querySelector('[name="memo"]').value.trim()
    };
    const label = saveBtn.textContent;
    saveBtn.disabled = true;
    saveBtn.textContent = '저장 중…';
    try {
      if (isNew) {
        await addItem('todos', { ...payload, done: false, done_at: null });
        toast('할 일을 추가했어요', { icon: '✅' });
      } else {
        await updateItem('todos', todo.id, payload);
        toast('수정했어요');
      }
      sheet.close();
    } catch (err) {
      // 실패하면 시트를 닫지 않아 입력한 내용이 남습니다. (이유는 store 쪽 토스트로 안내)
      console.error('[todo save]', err);
    } finally {
      saveBtn.disabled = false;
      saveBtn.textContent = label;
    }
  }

  saveBtn.addEventListener('click', save);
  footer.querySelector('[data-cancel]')?.addEventListener('click', () => sheet.close());
  footer.querySelector('[data-del]')?.addEventListener('click', async () => {
    sheet.close();
    const ok = await confirmSheet({ title: '할 일 삭제', message: `"${todo.title}"을(를) 지울까요?` });
    if (ok) { await removeItem('todos', todo.id); toast('지웠어요'); }
  });

  return sheet;
}

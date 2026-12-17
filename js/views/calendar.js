/* 달력(일정) 탭 */
import { state, items, addItem, updateItem, removeItem, toggleTodo } from '../store.js';
import {
  esc, toast, openSheet, confirmSheet, todayISO, addDays, addMonths, toISO, parseISO,
  fmtMD, fmtYMD, weekdayKo, weekdayIndex, avatarHTML, haptic
} from '../util.js';
import { holidayName } from '../holidays.js';
import { openTodoSheet } from './todos.js';

const today = () => todayISO();
let cursor = (() => { const d = new Date(); return { y: d.getFullYear(), m: d.getMonth() }; })();
let selected = today();
let viewMode = 'month';

/* ---------- 데이터 ---------- */
export function eventsOn(iso) {
  return items('events')
    .filter((e) => {
      const s = e.start_date;
      const end = e.end_date || e.start_date;
      return s && iso >= s && iso <= end;
    })
    .sort((a, b) => {
      if (a.all_day !== b.all_day) return a.all_day ? -1 : 1;
      return String(a.start_time || '').localeCompare(String(b.start_time || ''));
    });
}

function todosOn(iso) {
  return items('todos')
    .filter((t) => t.due_date === iso)
    .sort((a, b) => Number(a.done) - Number(b.done) || String(a.created_at).localeCompare(String(b.created_at)));
}

/* DB의 time 값은 '19:00:00' 형태라 앞 5글자만 씁니다 */
function hhmm(t) {
  return String(t || '').slice(0, 5);
}

function timeLabel(e) {
  if (e.all_day) return '종일';
  const s = hhmm(e.start_time);
  const t = hhmm(e.end_time);
  if (s && t) return `${s}~${t}`;
  return s || '';
}

/* 날짜 패널의 시간 칩: 종료 시간이 있으면 두 줄로 */
function agendaTimeHTML(e) {
  if (e.all_day) return '종일';
  const s = hhmm(e.start_time);
  const t = hhmm(e.end_time);
  if (!s) return '일정';
  return t
    ? `<span>${esc(s)}</span><span class="end">~${esc(t)}</span>`
    : esc(s);
}

/* ---------- 렌더 ---------- */
export function renderCalendar() {
  const wrap = document.createElement('div');
  wrap.className = 'page';

  const y = cursor.y;
  const m = cursor.m;
  const todayStr = today();

  const monthEvents = items('events').filter((e) => {
    const s = e.start_date || '';
    return s.startsWith(`${y}-${String(m + 1).padStart(2, '0')}`);
  }).length;

  wrap.innerHTML = `
    <div class="page-head">
      <div>
        <h2 class="page-title">달력</h2>
        <p class="page-sub">${monthEvents ? `이번 달 일정 <b>${monthEvents}개</b>` : '일정과 할 일을 한눈에'}</p>
      </div>
      <button class="btn btn-sm btn-primary" type="button" data-act="add-event">+ 일정</button>
    </div>

    <section class="card cal-card">
      <div class="cal-head">
        <div class="cal-month">${m + 1}월 <span class="y">${y}</span></div>
        <button class="chip" type="button" data-act="today" style="height:28px;padding:0 10px;font-size:11.5px">오늘</button>
        <div class="cal-nav">
          <button class="icon-round" type="button" data-nav="-1" aria-label="이전">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>
          </button>
          <button class="icon-round" type="button" data-nav="1" aria-label="다음">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg>
          </button>
        </div>
        <div class="view-toggle">
          <button type="button" data-view="month" class="${viewMode === 'month' ? 'active' : ''}">월</button>
          <button type="button" data-view="week" class="${viewMode === 'week' ? 'active' : ''}">주</button>
        </div>
      </div>
      ${viewMode === 'month' ? monthHTML(y, m, todayStr) : weekHTML(todayStr)}
    </section>

    ${dayPanelHTML(selected)}
  `;

  /* ---- 이벤트 위임 ---- */
  wrap.addEventListener('click', async (e) => {
    /* 1) 동작 버튼을 먼저 처리 (주간 행 안의 일정/할 일 클릭이 날짜 선택으로 새지 않도록) */
    const act = e.target.closest('[data-act]');
    if (act) {
      if (act.dataset.act === 'today') {
        const t = new Date();
        cursor = { y: t.getFullYear(), m: t.getMonth() };
        selected = todayStr;
        rerender(wrap);
        return;
      }
      if (act.dataset.act === 'add-event') { openEventSheet(null, selected); return; }

      if (act.dataset.act === 'toggle-todo') {
        haptic();
        await toggleTodo(act.dataset.id);
        return;
      }
      if (act.dataset.act === 'edit-event') {
        const ev = items('events').find((x) => x.id === act.dataset.id);
        if (ev) openEventSheet(ev, selected);
        return;
      }
      if (act.dataset.act === 'edit-todo') {
        const t = items('todos').find((x) => x.id === act.dataset.id);
        if (t) openTodoSheet(t);
        return;
      }
    }

    /* 2) 보기 전환 */
    const viewBtn = e.target.closest('[data-view]');
    if (viewBtn) { viewMode = viewBtn.dataset.view; rerender(wrap); return; }

    /* 3) 이전/다음 */
    const nav = e.target.closest('[data-nav]');
    if (nav) {
      const step = Number(nav.dataset.nav);
      if (viewMode === 'month') {
        const d = new Date(cursor.y, cursor.m + step, 1);
        cursor = { y: d.getFullYear(), m: d.getMonth() };
      } else {
        selected = addDays(selected, step * 7);
        const d = parseISO(selected);
        cursor = { y: d.getFullYear(), m: d.getMonth() };
      }
      rerender(wrap);
      return;
    }

    /* 4) 날짜 선택 */
    const dayBtn = e.target.closest('[data-date]');
    if (dayBtn) {
      selected = dayBtn.dataset.date;
      if (viewMode === 'week') {
        const d = parseISO(selected);
        if (d) cursor = { y: d.getFullYear(), m: d.getMonth() };
      }
      rerender(wrap);
    }
  });

  return wrap;
}

function rerender(wrap) {
  wrap.replaceWith(renderCalendar());
}

/* ---------- 월간 그리드 ---------- */
function monthCells(y, m) {
  const first = new Date(y, m, 1);
  const start = new Date(y, m, 1 - first.getDay());
  const cells = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    cells.push(d);
  }
  // 마지막 주가 전부 다음 달이면 잘라내기
  if (cells.length === 42) {
    const lastWeek = cells.slice(35);
    if (lastWeek.every((d) => d.getMonth() !== m)) cells.length = 35;
  }
  return cells;
}

function dotsHTML(iso) {
  const evs = eventsOn(iso);
  const tds = todosOn(iso);
  const dots = [];
  const important = evs.filter((e) => e.important).length;
  const normal = evs.length - important;
  const openTodos = tds.filter((t) => !t.done).length;

  for (let i = 0; i < Math.min(important, 2); i++) dots.push('<span class="dot important"></span>');
  if (normal > 0) dots.push('<span class="dot event"></span>');
  if (openTodos > 0) dots.push('<span class="dot todo"></span>');
  if (!dots.length && evs.length) dots.push('<span class="dot event"></span>');
  if (!dots.length && tds.length) dots.push('<span class="dot todo"></span>');
  if (dots.length > 3) dots.length = 3;
  return `<div class="dot-row">${dots.join('')}</div>`;
}

function monthHTML(y, m, todayStr) {
  const cells = monthCells(y, m);
  return `
    <div class="weekdays">
      ${['일', '월', '화', '수', '목', '금', '토'].map((d) => `<span>${d}</span>`).join('')}
    </div>
    <div class="grid">
      ${cells.map((d) => {
        const iso = toISO(d);
        const dow = d.getDay();
        const other = d.getMonth() !== m;
        const holi = holidayName(iso);
        const cls = [
          'day',
          other ? 'other' : '',
          dow === 0 ? 'sun' : '',
          dow === 6 ? 'sat' : '',
          holi ? 'holiday' : '',
          iso === todayStr ? 'today' : '',
          iso === selected ? 'selected' : ''
        ].filter(Boolean).join(' ');
        return `
          <button class="${cls}" type="button" data-date="${iso}" aria-label="${fmtYMD(iso)}${holi ? ' ' + holi : ''}">
            <span class="num">${d.getDate()}</span>
            ${dotsHTML(iso)}
            ${!other && holi ? `<span class="holiday-name">${esc(holi)}</span>` : ''}
          </button>`;
      }).join('')}
    </div>`;
}

/* ---------- 주간 리스트 ---------- */
function weekHTML(todayStr) {
  const d = parseISO(selected) || new Date();
  const start = new Date(d.getFullYear(), d.getMonth(), d.getDate() - d.getDay());
  const days = [];
  for (let i = 0; i < 7; i++) {
    days.push(new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
  }

  return `
    <div class="week-list">
      ${days.map((day) => {
        const iso = toISO(day);
        const dow = day.getDay();
        const holi = holidayName(iso);
        const evs = eventsOn(iso);
        const tds = todosOn(iso);
        const wdCls = ['week-date', dow === 0 ? 'sun' : '', dow === 6 ? 'sat' : '', holi ? 'holiday' : '', iso === todayStr ? 'today' : ''].filter(Boolean).join(' ');
        return `
          <div class="week-row ${iso === todayStr ? 'today' : ''}" data-date="${iso}" role="button" tabindex="0">
            <div class="${wdCls}">
              <span class="wd">${weekdayKo(iso)}</span>
              <span class="d">${day.getDate()}</span>
            </div>
            <div class="week-items">
              ${holi ? `<div class="week-item event important"><span class="wt-title" style="font-weight:700;color:#b8822f">🎌 ${esc(holi)}</span></div>` : ''}
              ${evs.map((ev) => `
                <div class="week-item event ${ev.important ? 'important' : ''}" data-act="edit-event" data-id="${esc(ev.id)}">
                  <span class="wt">${esc(timeLabel(ev))}</span>
                  <span class="wt-title">${ev.important ? '★ ' : ''}${esc(ev.title)}</span>
                </div>`).join('')}
              ${tds.map((t) => `
                <div class="week-item todo ${t.done ? 'done' : ''}" data-act="edit-todo" data-id="${esc(t.id)}">
                  <span class="wt">${t.done ? '✓' : '·'}</span>
                  <span class="wt-title">${esc(t.title)}</span>
                </div>`).join('')}
              ${!holi && !evs.length && !tds.length ? '<span class="week-empty">비어 있음</span>' : ''}
            </div>
          </div>`;
      }).join('')}
    </div>`;
}

/* ---------- 선택한 날짜 패널 ---------- */
function dayPanelHTML(iso) {
  const evs = eventsOn(iso);
  const tds = todosOn(iso);
  const holi = holidayName(iso);
  const dow = weekdayIndex(iso);
  const isToday = iso === today();

  return `
    <section class="day-panel">
      <div class="day-panel-head">
        <div class="day-panel-date">
          ${fmtMD(iso)}
          <span class="wd">${weekdayKo(iso)}요일</span>
          ${isToday ? '<span class="due today" style="margin-left:4px">오늘</span>' : ''}
          ${holi ? `<span class="holi" style="font-size:12px;margin-left:5px">· ${esc(holi)}</span>` : ''}
        </div>
        <span class="spacer"></span>
        <button class="icon-round" type="button" data-act="add-event" aria-label="일정 추가">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>
        </button>
      </div>

      ${evs.length === 0 && tds.length === 0 ? `
        <div class="day-panel-empty">이 날은 비어 있어요. <b>+</b> 로 일정을 추가해 보세요.</div>
      ` : `
        ${evs.map((ev) => `
          <div class="agenda-item ${ev.important ? 'important' : ''}" data-act="edit-event" data-id="${esc(ev.id)}" role="button" tabindex="0">
            <span class="agenda-time">${agendaTimeHTML(ev)}</span>
            <div class="agenda-main">
              <div class="agenda-title">${ev.important ? '★ ' : ''}${esc(ev.title)}</div>
              <div class="agenda-meta">
                ${ev.end_date && ev.end_date !== ev.start_date ? `<span>${fmtMD(ev.start_date)} ~ ${fmtMD(ev.end_date)}</span>` : '<span>일정</span>'}
                ${ev.location ? `<span class="agenda-loc">📍 ${esc(ev.location)}</span>` : ''}
                ${ev.memo ? `<span>· ${esc(ev.memo)}</span>` : ''}
                ${ev.created_by ? `<span>· ${esc(ev.created_by)}</span>` : ''}
              </div>
            </div>
          </div>`).join('')}

        ${tds.map((t) => `
          <div class="agenda-item todo ${t.done ? 'done' : ''}" data-act="edit-todo" data-id="${esc(t.id)}" role="button" tabindex="0">
            <button class="check ${t.done ? 'on' : ''}" type="button" data-act="toggle-todo" data-id="${esc(t.id)}" aria-label="완료">
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.2 4.2L19 7"/></svg>
            </button>
            <div class="agenda-main">
              <div class="agenda-title">${esc(t.title)}</div>
              <div class="agenda-meta">
                <span>할 일</span>
                ${t.assignee ? `<span>· ${esc(t.assignee)}</span>` : ''}
                ${t.memo ? `<span>· ${esc(t.memo)}</span>` : ''}
              </div>
            </div>
          </div>`).join('')}
      `}
    </section>`;
}

/* ---------- 일정 추가/수정 시트 ---------- */
export function openEventSheet(event, dateISO) {
  const isNew = !event;
  const baseDate = dateISO || event?.start_date || today();

  const body = document.createElement('div');
  body.style.cssText = 'display:flex;flex-direction:column;gap:13px';
  body.innerHTML = `
    <div class="field">
      <label>일정</label>
      <input class="input" name="title" data-focus-key="event-title" value="${esc(event?.title || '')}" placeholder="예: 병원 예약" />
    </div>

    <div class="form-row">
      <div class="field">
        <label>시작일</label>
        <input class="input" type="date" name="start_date" value="${esc(event?.start_date || baseDate)}" />
      </div>
      <div class="field">
        <label>종료일 (선택)</label>
        <input class="input" type="date" name="end_date" value="${esc(event?.end_date || '')}" />
      </div>
    </div>

    <div class="switch-row">
      <div class="st"><b>종일 일정</b><span>시간 없이 하루 종일</span></div>
      <button class="switch ${event?.all_day === false ? '' : 'on'}" type="button" data-switch="all_day" aria-pressed="true" aria-label="종일 일정"></button>
    </div>

    <div class="form-row" data-time-field>
      <div class="field">
        <label>시작 시간</label>
        <input class="input" type="time" name="start_time" value="${esc(hhmm(event?.start_time) || '19:00')}" />
      </div>
      <div class="field">
        <label>종료 시간 (선택)</label>
        <input class="input" type="time" name="end_time" value="${esc(hhmm(event?.end_time))}" />
      </div>
    </div>

    <div class="field">
      <label>장소 (선택)</label>
      <input class="input" name="location" value="${esc(event?.location || '')}" placeholder="예: 초월읍 행정복지센터" />
    </div>

    <div class="switch-row">
      <div class="st"><b>중요 일정</b><span>달력에서 ★ 로 강조</span></div>
      <button class="switch ${event?.important ? 'on' : ''}" type="button" data-switch="important" aria-pressed="${!!event?.important}" aria-label="중요 일정"></button>
    </div>

    <div class="field">
      <label>메모</label>
      <textarea class="textarea" name="memo" placeholder="준비물이나 참고할 점" style="min-height:80px">${esc(event?.memo || '')}</textarea>
    </div>
    ${event ? `<p class="tiny muted">${esc(event.created_by || '')} 님이 추가</p>` : ''}
  `;

  const footer = document.createElement('div');
  footer.style.cssText = 'display:flex;gap:8px;width:100%';
  footer.innerHTML = isNew
    ? `<button class="btn" type="button" data-cancel>취소</button><button class="btn btn-primary" type="button" data-save>추가</button>`
    : `<button class="btn btn-danger" type="button" data-del>삭제</button><button class="btn btn-primary" type="button" data-save>저장</button>`;

  const sheet = openSheet({ title: isNew ? '일정 추가' : '일정 수정', body, footer });
  setTimeout(() => body.querySelector('[name="title"]')?.focus(), 60);

  const flags = {
    all_day: event?.all_day !== false,
    important: !!event?.important
  };
  const timeField = body.querySelector('[data-time-field]');
  const syncTimeField = () => { timeField.style.display = flags.all_day ? 'none' : ''; };
  syncTimeField();

  body.querySelectorAll('[data-switch]').forEach((sw) => {
    sw.addEventListener('click', () => {
      const key = sw.dataset.switch;
      flags[key] = !flags[key];
      sw.classList.toggle('on', flags[key]);
      sw.setAttribute('aria-pressed', String(flags[key]));
      if (key === 'all_day') syncTimeField();
    });
  });

  const saveBtn = footer.querySelector('[data-save]');

  async function save() {
    if (saveBtn.disabled) return;
    const title = body.querySelector('[name="title"]').value.trim();
    const startDate = body.querySelector('[name="start_date"]').value;
    const endDate = body.querySelector('[name="end_date"]').value;
    if (!title) { toast('일정 이름을 적어주세요'); return; }
    if (!startDate) { toast('날짜를 선택해 주세요'); return; }
    if (endDate && endDate < startDate) { toast('종료일이 시작일보다 빨라요'); return; }

    const startTime = flags.all_day ? '' : body.querySelector('[name="start_time"]').value;
    const endTime = flags.all_day ? '' : body.querySelector('[name="end_time"]').value;
    const sameDay = !endDate || endDate === startDate;
    if (startTime && endTime && sameDay && endTime < startTime) {
      toast('종료 시간이 시작 시간보다 빨라요');
      return;
    }

    const payload = {
      title,
      start_date: startDate,
      end_date: endDate || null,
      all_day: flags.all_day,
      start_time: startTime || null,
      end_time: endTime || null,
      location: body.querySelector('[name="location"]').value.trim(),
      important: flags.important,
      memo: body.querySelector('[name="memo"]').value.trim()
    };

    const label = saveBtn.textContent;
    saveBtn.disabled = true;
    saveBtn.textContent = '저장 중…';
    try {
      if (isNew) {
        await addItem('events', payload);
        toast('일정을 추가했어요', { icon: '📅' });
        const d = parseISO(startDate);
        if (d) { cursor = { y: d.getFullYear(), m: d.getMonth() }; selected = startDate; }
      } else {
        await updateItem('events', event.id, payload);
        toast('수정했어요');
      }
      sheet.close();
    } catch (err) {
      // 실패하면 시트를 닫지 않아 입력한 내용이 남습니다. (이유는 store 쪽 토스트로 안내)
      console.error('[event save]', err);
    } finally {
      saveBtn.disabled = false;
      saveBtn.textContent = label;
    }
  }

  saveBtn.addEventListener('click', save);
  footer.querySelector('[data-cancel]')?.addEventListener('click', () => sheet.close());
  footer.querySelector('[data-del]')?.addEventListener('click', async () => {
    sheet.close();
    const ok = await confirmSheet({ title: '일정 삭제', message: `"${event.title}"을(를) 지울까요?` });
    if (ok) { await removeItem('events', event.id); toast('지웠어요'); }
  });

  return sheet;
}

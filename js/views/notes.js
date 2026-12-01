/* 메모 탭 */
import { state, items, addItem, updateItem, removeItem } from '../store.js';
import { esc, toast, openSheet, confirmSheet, timeAgo, avatarHTML } from '../util.js';

let query = '';

function filtered() {
  const q = query.trim().toLowerCase();
  return items('notes')
    .filter((n) => !q || `${n.title || ''} ${n.body || ''}`.toLowerCase().includes(q))
    .sort((a, b) => {
      if (!!a.pinned !== !!b.pinned) return a.pinned ? -1 : 1;
      return String(b.updated_at || b.created_at || '').localeCompare(String(a.updated_at || a.created_at || ''));
    });
}

function noteHTML(n) {
  return `
    <article class="note-card ${n.pinned ? 'pinned' : ''}" data-id="${esc(n.id)}" role="button" tabindex="0">
      <div class="note-top">
        <h3 class="note-title">${esc(n.title || '제목 없는 메모')}</h3>
        ${n.pinned ? `<span class="note-pin" aria-label="고정됨">
          <svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor"><path d="M14.5 3.2l6.3 6.3-1.8 1.8-.9-.5-3.4 3.4.2 2.6-1.7 1.7-3.9-3.9-4.9 4.9-1.2-1.2 4.9-4.9L4.2 10l1.7-1.7 2.6.2L11.9 5l-.5-.9z"/></svg>
        </span>` : ''}
      </div>
      ${n.body ? `<p class="note-body">${esc(n.body)}</p>` : ''}
      <div class="note-foot">
        ${avatarHTML(n.created_by, state.config)}
        <span>${esc(n.created_by || '')}</span>
        <span class="divider"></span>
        <span>${timeAgo(n.updated_at || n.created_at)}</span>
      </div>
    </article>`;
}

function listHTML() {
  const list = filtered();
  if (!list.length) {
    return `<div class="empty">
      <span class="emoji">${query ? '🔍' : '📝'}</span>
      <span class="t">${query ? '검색 결과가 없어요' : '메모가 비어 있어요'}</span>
      <span class="s">${query ? '다른 단어로 찾아보세요.' : '장보기 메모, 집안일 분담,<br/>중요한 내용을 자유롭게 적어두세요.'}</span>
    </div>`;
  }
  return list.map(noteHTML).join('');
}

export function renderNotes() {
  const wrap = document.createElement('div');
  wrap.className = 'page';

  const total = items('notes').length;
  const pinned = items('notes').filter((n) => n.pinned).length;

  wrap.innerHTML = `
    <div class="page-head">
      <div>
        <h2 class="page-title">메모</h2>
        <p class="page-sub">${total ? `${total}개 · 고정 ${pinned}개` : '자유롭게 적는 공간'}</p>
      </div>
      <button class="btn btn-sm btn-primary" type="button" data-act="add">+ 새 메모</button>
    </div>

    <div class="search-bar">
      <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>
      <input type="search" placeholder="메모 검색" data-focus-key="note-search" value="${esc(query)}" aria-label="메모 검색" />
      ${query ? '<button class="icon-round" type="button" data-act="clear" style="width:26px;height:26px;flex-basis:26px" aria-label="지우기">✕</button>' : ''}
    </div>

    <div id="note-list" style="display:flex;flex-direction:column;gap:10px">
      ${listHTML()}
    </div>
  `;

  const input = wrap.querySelector('input[type="search"]');
  const listEl = wrap.querySelector('#note-list');

  input.addEventListener('input', () => {
    query = input.value;
    listEl.innerHTML = listHTML();
    const clearBtn = wrap.querySelector('[data-act="clear"]');
    if (query && !clearBtn) {
      const b = document.createElement('button');
      b.className = 'icon-round';
      b.type = 'button';
      b.dataset.act = 'clear';
      b.style.cssText = 'width:26px;height:26px;flex-basis:26px';
      b.setAttribute('aria-label', '지우기');
      b.textContent = '✕';
      b.addEventListener('click', () => { query = ''; input.value = ''; input.dispatchEvent(new Event('input')); input.focus(); });
      wrap.querySelector('.search-bar').appendChild(b);
    } else if (!query && clearBtn) {
      clearBtn.remove();
    }
  });

  wrap.addEventListener('click', async (e) => {
    if (e.target.closest('[data-act="clear"]')) {
      query = '';
      input.value = '';
      listEl.innerHTML = listHTML();
      wrap.querySelector('[data-act="clear"]')?.remove();
      input.focus();
      return;
    }

    const add = e.target.closest('[data-act="add"]');
    if (add) { openNoteSheet(null); return; }

    const card = e.target.closest('.note-card');
    if (card) {
      const n = items('notes').find((x) => x.id === card.dataset.id);
      if (n) openNoteSheet(n);
    }
  });

  return wrap;
}

/* ---- 메모 작성/수정 시트 ---- */
export function openNoteSheet(note) {
  const isNew = !note;
  const body = document.createElement('div');
  body.style.cssText = 'display:flex;flex-direction:column;gap:12px';
  body.innerHTML = `
    <div class="field">
      <label>제목</label>
      <input class="input" name="title" data-focus-key="note-title" value="${esc(note?.title || '')}" placeholder="예: 이번 주 장보기 메모" />
    </div>
    <div class="field">
      <label>내용</label>
      <textarea class="textarea" name="body" style="min-height:200px" placeholder="자유롭게 적어주세요">${esc(note?.body || '')}</textarea>
    </div>
    <div class="switch-row">
      <div class="st"><b>맨 위에 고정</b><span>중요한 메모를 목록 최상단에</span></div>
      <button class="switch ${note?.pinned ? 'on' : ''}" type="button" data-switch aria-pressed="${!!note?.pinned}" aria-label="고정"></button>
    </div>
    ${note ? `<p class="tiny muted">${esc(note.created_by || '')} 님이 작성 · ${timeAgo(note.created_at)}</p>` : ''}
  `;

  const footer = document.createElement('div');
  footer.style.cssText = 'display:flex;gap:8px;width:100%';
  footer.innerHTML = isNew
    ? `<button class="btn" type="button" data-cancel>취소</button><button class="btn btn-primary" type="button" data-save>저장</button>`
    : `<button class="btn btn-danger" type="button" data-del>삭제</button><button class="btn btn-primary" type="button" data-save>저장</button>`;

  const sheet = openSheet({ title: isNew ? '새 메모' : '메모 수정', body, footer });
  setTimeout(() => body.querySelector('[name="title"]')?.focus(), 60);

  let pinned = !!note?.pinned;
  const sw = body.querySelector('[data-switch]');
  sw.addEventListener('click', () => {
    pinned = !pinned;
    sw.classList.toggle('on', pinned);
    sw.setAttribute('aria-pressed', String(pinned));
  });

  async function save() {
    const title = body.querySelector('[name="title"]').value.trim();
    const text = body.querySelector('[name="body"]').value.trim();
    if (!title && !text) { toast('내용을 적어주세요'); return; }
    const payload = { title: title || (text.split('\n')[0] || '').slice(0, 30), body: text, pinned };
    if (isNew) {
      await addItem('notes', payload);
      toast('메모를 저장했어요', { icon: '📝' });
    } else {
      await updateItem('notes', note.id, payload);
      toast('수정했어요');
    }
    sheet.close();
  }

  footer.querySelector('[data-save]').addEventListener('click', save);
  footer.querySelector('[data-cancel]')?.addEventListener('click', () => sheet.close());
  footer.querySelector('[data-del]')?.addEventListener('click', async () => {
    sheet.close();
    const ok = await confirmSheet({ title: '메모 삭제', message: `"${note.title || '메모'}"를 지울까요?` });
    if (ok) { await removeItem('notes', note.id); toast('지웠어요'); }
  });

  return sheet;
}

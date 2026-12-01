/* 장보기 탭 */
import { state, items, addItem, updateItem, removeItem, toggleShopping } from '../store.js';
import {
  esc, toast, openSheet, confirmSheet, timeAgo, avatarHTML, haptic, toISO
} from '../util.js';

export const DEFAULT_CATEGORIES = [
  { name: '과일·채소', emoji: '🥬' },
  { name: '정육·수산', emoji: '🥩' },
  { name: '유제품·계란', emoji: '🥛' },
  { name: '가공·양념', emoji: '🧴' },
  { name: '생활·기타', emoji: '🧺' }
];

const CATEGORY_EMOJI = Object.fromEntries(DEFAULT_CATEGORIES.map((c) => [c.name, c.emoji]));
const collapsed = new Set();

const GUESS = [
  ['과일·채소', ['사과', '배', '양파', '대파', '감자', '당근', '오이', '상추', '시금치', '토마토', '바나나', '귤', '딸기', '수박', '포도', '마늘', '애호박', '버섯', '깻잎', '양배추', '브로콜리', '레몬', '아보카도', '채소', '과일', '파프리카', '고추']],
  ['정육·수산', ['소고기', '돼지고기', '닭고기', '삼겹살', '목살', '고기', '생선', '새우', '오징어', '고등어', '연어', '조개', '참치', '갈비', '닭다리', '닭가슴살']],
  ['유제품·계란', ['우유', '계란', '달걀', '치즈', '버터', '요거트', '요구르트', '두유', '생크림', '우유']],
  ['가공·양념', ['두부', '라면', '김치', '간장', '소금', '설탕', '고추장', '된장', '식용유', '참기름', '마요네즈', '케첩', '파스타', '밀가루', '만두', '햄', '소시지', '통조림', '커피', '즉석', '스프', '참치캔']],
  ['생활·기타', ['휴지', '세제', '샴푸', '비누', '치약', '칫솔', '수건', '봉투', '쓰레기', '행주', '물티슈', '기저귀', '마스크', '건전지', '전구', '주방', '수세미', '섬유유연제']]
];

export function guessCategory(title) {
  const t = String(title || '');
  for (const [cat, words] of GUESS) {
    if (words.some((w) => t.includes(w))) return cat;
  }
  return '기타';
}

const UNITS = '개|팩|봉|병|근|단|모|판|박스|kg|g|ml|L|리터|장|통|세트|줄|캔|컵|팩입|구';
const QTY_RE = new RegExp(`^(.*?)\\s*(\\d+(?:\\.\\d+)?\\s*(?:${UNITS}))$`, 'i');

export function parseQuickAdd(text) {
  const raw = String(text || '').trim().replace(/\s+/g, ' ');
  if (!raw) return null;
  const m = raw.match(QTY_RE);
  if (m && m[1].trim()) {
    return { title: m[1].trim(), qty: m[2].replace(/\s+/g, '') };
  }
  return { title: raw, qty: '' };
}

export function allCategories() {
  const names = new Set(DEFAULT_CATEGORIES.map((c) => c.name));
  items('shopping_items').forEach((i) => { if (i.category) names.add(i.category); });
  names.add('기타');
  return [...names];
}

function emojiFor(cat) {
  if (CATEGORY_EMOJI[cat]) return CATEGORY_EMOJI[cat];
  if (cat === '기타') return '🛒';
  return '🏷️';
}

function itemHTML(item) {
  const meta = [];
  if (item.qty) meta.push(`<span class="item-note">${esc(item.qty)}</span>`);
  if (item.memo) meta.push(`<span class="item-note">${esc(item.memo)}</span>`);
  return `
    <div class="item ${item.done ? 'done' : ''}" data-id="${esc(item.id)}">
      <button class="check ${item.done ? 'on' : ''}" type="button" data-act="toggle" aria-label="${item.done ? '완료 취소' : '완료'}" aria-pressed="${item.done}">
        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.2 4.2L19 7"/></svg>
      </button>
      <div class="item-main" data-act="edit">
        <div class="item-title">${esc(item.title)}</div>
        ${meta.length ? `<div class="item-meta">${meta.join('')}</div>` : ''}
      </div>
      <div class="item-tail">
        <span class="tiny muted">${esc(item.created_by || '')}</span>
        ${avatarHTML(item.created_by, state.config)}
      </div>
    </div>`;
}

export function renderShopping() {
  const wrap = document.createElement('div');
  wrap.className = 'page';

  const all = items('shopping_items');
  const open = all.filter((i) => !i.done).sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
  const done = all.filter((i) => i.done).sort((a, b) => String(b.done_at || '').localeCompare(String(a.done_at || '')));
  const todayCount = all.filter((i) => i.created_at && toISO(new Date(i.created_at)) === toISO(new Date())).length;

  const groups = new Map();
  open.forEach((it) => {
    const cat = it.category || '기타';
    if (!groups.has(cat)) groups.set(cat, []);
    groups.get(cat).push(it);
  });
  const order = [
    ...DEFAULT_CATEGORIES.map((c) => c.name).filter((n) => groups.has(n)),
    ...[...groups.keys()].filter((n) => !CATEGORY_EMOJI[n] && n !== '기타').sort(),
    ...(groups.has('기타') ? ['기타'] : [])
  ];

  wrap.innerHTML = `
    <div class="page-head">
      <div>
        <h2 class="page-title">장보기</h2>
        <p class="page-sub">${open.length ? `<b>${open.length}개</b> 남았어요` : '장바구니가 비었어요'}${todayCount ? ` · 오늘 ${todayCount}개 담음` : ''}</p>
      </div>
      <button class="btn btn-sm btn-soft" type="button" data-act="add-detail">+ 자세히</button>
    </div>

    <form class="quick-add" data-form="quick" autocomplete="off">
      <input name="title" data-focus-key="shopping-quick" placeholder="품목 입력 (예: 우유 2개)" enterkeyhint="done" aria-label="품목" />
      <button class="add-btn" type="submit" aria-label="추가">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>
      </button>
    </form>

    ${open.length === 0 && done.length === 0 ? `
      <div class="empty">
        <span class="emoji">🧺</span>
        <span class="t">장보기 목록이 비어 있어요</span>
        <span class="s">위에 품목을 적고 + 를 누르면<br/>바로 목록에 담깁니다.</span>
      </div>` : ''}

    ${order.map((cat) => {
      const list = groups.get(cat);
      const isCollapsed = collapsed.has(cat);
      return `
        <div class="group ${isCollapsed ? 'collapsed' : ''}" data-group="${esc(cat)}">
          <button class="group-head" type="button" data-act="collapse" data-cat="${esc(cat)}">
            <span class="group-emoji">${emojiFor(cat)}</span>
            <span class="group-name">${esc(cat)}</span>
            <span class="group-count">${list.length}</span>
            <svg class="chev" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>
          </button>
          <div class="group-body">${list.map(itemHTML).join('')}</div>
        </div>`;
    }).join('')}

    ${done.length ? `
      <div class="done-head">
        <span>완료 ${done.length}개</span>
        <span class="line"></span>
        <button class="btn btn-sm btn-ghost" type="button" data-act="clear-done">비우기</button>
      </div>
      <div class="group-body">${done.map(itemHTML).join('')}</div>
    ` : ''}

    <button class="add-detail" type="button" data-act="add-detail">
      <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>
      수량·메모·카테고리까지 적어서 추가
    </button>
  `;

  /* ---- 이벤트 ---- */
  const form = wrap.querySelector('[data-form="quick"]');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const input = form.querySelector('input');
    const parsed = parseQuickAdd(input.value);
    if (!parsed) { toast('품목을 적어주세요'); input.focus(); return; }
    input.value = '';
    haptic();
    await addItem('shopping_items', {
      title: parsed.title,
      qty: parsed.qty,
      category: guessCategory(parsed.title),
      memo: '',
      done: false,
      done_at: null
    });
  });

  wrap.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;

    if (btn.dataset.act === 'collapse') {
      const cat = btn.dataset.cat;
      const group = btn.closest('.group');
      if (collapsed.has(cat)) collapsed.delete(cat); else collapsed.add(cat);
      group.classList.toggle('collapsed');
      return;
    }

    if (btn.dataset.act === 'toggle') {
      const id = btn.closest('.item')?.dataset.id;
      haptic();
      await toggleShopping(id);
      return;
    }

    if (btn.dataset.act === 'edit') {
      const id = btn.closest('.item')?.dataset.id;
      const item = items('shopping_items').find((i) => i.id === id);
      if (item) openShoppingSheet(item);
      return;
    }

    if (btn.dataset.act === 'add-detail') {
      openShoppingSheet(null);
      return;
    }

    if (btn.dataset.act === 'clear-done') {
      const ok = await confirmSheet({
        title: '완료 항목 비우기',
        message: `완료된 ${done.length}개를 목록에서 지울까요?`,
        okText: '비우기'
      });
      if (!ok) return;
      for (const it of [...done]) await removeItem('shopping_items', it.id);
      toast('완료 항목을 비웠어요');
    }
  });

  return wrap;
}

/* ---- 품목 추가/수정 시트 ---- */
export function openShoppingSheet(item) {
  const isNew = !item;
  const cats = allCategories();

  const body = document.createElement('div');
  body.innerHTML = `
    <div class="field">
      <label>품목</label>
      <input class="input" name="title" data-focus-key="shop-title" value="${esc(item?.title || '')}" placeholder="예: 우유" />
    </div>
    <div class="form-row">
      <div class="field">
        <label>수량</label>
        <input class="input" name="qty" value="${esc(item?.qty || '')}" placeholder="예: 2개" />
      </div>
      <div class="field">
        <label>카테고리</label>
        <input class="input" name="category" list="shop-cat-list" value="${esc(item?.category || '')}" placeholder="과일·채소" />
        <datalist id="shop-cat-list">${cats.map((c) => `<option value="${esc(c)}"></option>`).join('')}</datalist>
      </div>
    </div>
    <div class="field">
      <label>메모</label>
      <input class="input" name="memo" value="${esc(item?.memo || '')}" placeholder="예: 찌개용, 냉장 코너" />
    </div>
    ${item ? `<p class="tiny muted">${esc(item.created_by || '')} 님이 추가 · ${timeAgo(item.created_at)}</p>` : ''}
  `;

  const footer = document.createElement('div');
  footer.style.cssText = 'display:flex;gap:8px;width:100%';
  footer.innerHTML = isNew
    ? `<button class="btn" type="button" data-cancel>취소</button><button class="btn btn-primary" type="button" data-save>추가</button>`
    : `<button class="btn btn-danger" type="button" data-del>삭제</button><button class="btn btn-primary" type="button" data-save>저장</button>`;

  const sheet = openSheet({
    title: isNew ? '품목 추가' : '품목 수정',
    body,
    footer
  });

  setTimeout(() => body.querySelector('[name="title"]')?.focus(), 60);

  async function save() {
    const title = body.querySelector('[name="title"]').value.trim();
    if (!title) { toast('품목 이름을 적어주세요'); return; }
    const payload = {
      title,
      qty: body.querySelector('[name="qty"]').value.trim(),
      category: body.querySelector('[name="category"]').value.trim() || guessCategory(title),
      memo: body.querySelector('[name="memo"]').value.trim()
    };
    if (isNew) {
      await addItem('shopping_items', { ...payload, done: false, done_at: null });
      toast('장보기에 담았어요', { icon: '🧺' });
    } else {
      await updateItem('shopping_items', item.id, payload);
      toast('수정했어요');
    }
    sheet.close();
  }

  footer.querySelector('[data-save]').addEventListener('click', save);
  footer.querySelector('[data-cancel]')?.addEventListener('click', () => sheet.close());
  footer.querySelector('[data-del]')?.addEventListener('click', async () => {
    sheet.close();
    const ok = await confirmSheet({ title: '품목 삭제', message: `"${item.title}"을(를) 지울까요?` });
    if (ok) { await removeItem('shopping_items', item.id); toast('지웠어요'); }
  });

  body.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); save(); }
  });

  return sheet;
}

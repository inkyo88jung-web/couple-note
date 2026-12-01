/* 설정 시트 */
import {
  state, saveConfig, connect, generateRoomCode, exportData, importData, resetData
} from '../store.js';
import { esc, toast, openSheet, confirmSheet, copyText, debounce } from '../util.js';

const VERSION = '1.0.0';

export function openSettings() {
  const cfg = state.config;

  const body = document.createElement('div');
  body.style.cssText = 'display:flex;flex-direction:column;gap:18px;padding-bottom:6px';

  body.innerHTML = `
    <section class="settings-section">
      <div class="section-title">👤 우리 이름</div>
      <div class="settings-card">
        <div class="form-row">
          <div class="field">
            <label>내 이름</label>
            <input class="input" name="userName" value="${esc(cfg.userName)}" placeholder="예: 남편" maxlength="10" />
          </div>
          <div class="field">
            <label>상대 이름</label>
            <input class="input" name="partnerName" value="${esc(cfg.partnerName)}" placeholder="예: 아내" maxlength="10" />
          </div>
        </div>
        <p class="hint muted">할 일 담당, 추가한 사람 표시에 쓰입니다. 두 사람이 같은 이름을 쓰면 서로 알아보기 쉬워요.</p>
      </div>
    </section>

    <section class="settings-section">
      <div class="section-title">🔗 함께 쓰는 방</div>
      <div class="settings-card">
        <div class="code-box">
          <code id="room-code">${esc(cfg.roomCode)}</code>
          <button class="btn btn-sm" type="button" data-copy>복사</button>
        </div>
        <p class="hint muted">이 코드를 상대 폰 <b>설정 → 방 코드 입력</b>에 넣으면 같은 노트를 봅니다. 남에게 보이면 안 되는 값이에요.</p>
        <div class="field">
          <label>방 코드로 연결</label>
          <div style="display:flex;gap:8px">
            <input class="input" name="roomInput" placeholder="예: K7QM-4XPB" style="text-transform:uppercase" />
            <button class="btn" type="button" data-join style="flex:0 0 auto">연결</button>
          </div>
        </div>
        <button class="btn btn-sm" type="button" data-newcode style="align-self:flex-start">새 방 코드 만들기</button>
      </div>
    </section>

    <section class="settings-section">
      <div class="section-title">☁️ 실시간 동기화 (Supabase)</div>
      <div class="settings-card">
        <div class="status-box ${state.status === 'online' ? 'ok' : state.status === 'error' ? 'err' : ''}" id="status-box">
          <span class="sd"></span>
          <div>
            <b>${state.status === 'online' ? '실시간 연결됨' : state.status === 'connecting' ? '연결 중…' : state.status === 'error' ? '연결 오류' : '오프라인 데모 모드'}</b><br/>
            ${esc(state.statusMessage || '')}
          </div>
        </div>
        <div class="field">
          <label>Project URL</label>
          <input class="input" name="supabaseUrl" value="${esc(cfg.supabaseUrl)}" placeholder="https://xxxx.supabase.co" autocomplete="off" spellcheck="false" />
        </div>
        <div class="field">
          <label>anon public key</label>
          <input class="input" name="supabaseAnonKey" value="${esc(cfg.supabaseAnonKey)}" placeholder="eyJhbGciOi..." autocomplete="off" spellcheck="false" />
        </div>
        <div style="display:flex;gap:8px">
          <button class="btn btn-primary" type="button" data-connect style="flex:1">연결하기</button>
          <button class="btn" type="button" data-demo>데모로 전환</button>
        </div>
        <p class="hint muted">supabase.com 무료 프로젝트 → Settings &gt; API 의 값을 넣고, 저장소의 <b>supabase_schema.sql</b> 을 SQL Editor 에서 한 번 실행하세요. 입력한 값은 이 기기에만 저장됩니다.</p>
      </div>
    </section>

    <section class="settings-section">
      <div class="section-title">💾 데이터</div>
      <div class="settings-card">
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn btn-sm" type="button" data-export>백업 내보내기</button>
          <button class="btn btn-sm" type="button" data-import>백업 가져오기</button>
          <button class="btn btn-sm btn-danger" type="button" data-reset>모두 지우기</button>
        </div>
        <input type="file" accept="application/json,.json" data-file hidden />
        <p class="hint muted">내보낸 JSON 파일은 다른 폰에서 가져올 수 있어요.</p>
      </div>
    </section>

    <section class="settings-section">
      <div class="section-title">📲 홈 화면에 앱으로 추가</div>
      <div class="settings-card">
        <p class="hint" style="font-size:12px;line-height:1.7;color:var(--text-soft)">
          <b>안드로이드(Chrome)</b> — 오른쪽 위 ⋮ → <b>홈 화면에 추가</b><br/>
          <b>아이폰(Safari)</b> — 아래 공유 버튼 → <b>홈 화면에 추가</b>
        </p>
        <p class="hint muted">한 번 추가하면 앱처럼 전체 화면으로 열리고, 인터넷이 잠깐 끊겨도 화면은 열립니다.</p>
      </div>
    </section>

    <p class="about">
      우리 노트 v${VERSION}<br/>
      장보기 · 할 일 · 달력 · 메모를 둘이 함께.
    </p>
  `;

  const sheet = openSheet({ title: '설정', body });

  const nameInputs = body.querySelectorAll('[name="userName"], [name="partnerName"]');
  const saveNames = debounce(() => {
    const userName = body.querySelector('[name="userName"]').value.trim() || '나';
    const partnerName = body.querySelector('[name="partnerName"]').value.trim() || '상대';
    saveConfig({ userName, partnerName });
  }, 400);
  nameInputs.forEach((input) => input.addEventListener('input', saveNames));

  body.querySelector('[data-copy]').addEventListener('click', async () => {
    const ok = await copyText(state.config.roomCode);
    toast(ok ? '방 코드를 복사했어요' : '복사하지 못했어요. 직접 눌러 선택해 주세요');
  });

  body.querySelector('[data-join]').addEventListener('click', async () => {
    const raw = body.querySelector('[name="roomInput"]').value.trim().toUpperCase().replace(/\s/g, '');
    if (!raw) { toast('방 코드를 입력해 주세요'); return; }
    if (raw === state.config.roomCode) { toast('이미 이 방을 쓰고 있어요'); return; }
    saveConfig({ roomCode: raw });
    toast('방을 연결하는 중…');
    await connect();
    toast(state.status === 'error' ? '연결 실패 · 설정을 확인해 주세요' : '방을 연결했어요');
    sheet.close();
    openSettings();
  });

  body.querySelector('[data-newcode]').addEventListener('click', async () => {
    const ok = await confirmSheet({
      title: '새 방 코드 만들기',
      message: '지금 노트는 예전 코드에 그대로 남고, 새 코드로 새 방을 만듭니다. 계속할까요?',
      okText: '만들기'
    });
    if (!ok) return;
    const code = generateRoomCode();
    saveConfig({ roomCode: code });
    await connect();
    toast(`새 방 코드: ${code}`);
    sheet.close();
    openSettings();
  });

  body.querySelector('[data-connect]').addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    const url = body.querySelector('[name="supabaseUrl"]').value.trim().replace(/\/$/, '');
    const key = body.querySelector('[name="supabaseAnonKey"]').value.trim();
    if (!url || !key) { toast('Project URL 과 anon key 를 모두 넣어주세요'); return; }

    btn.disabled = true;
    btn.textContent = '연결 중…';
    saveConfig({ supabaseUrl: url, supabaseAnonKey: key });
    await connect();
    btn.disabled = false;
    btn.textContent = '연결하기';

    const box = body.querySelector('#status-box');
    const ok = state.status === 'online';
    box.className = `status-box ${ok ? 'ok' : 'err'}`;
    box.innerHTML = `<span class="sd"></span><div><b>${ok ? '실시간 연결됨' : '연결 실패'}</b><br/>${esc(state.statusMessage || '')}</div>`;
    toast(ok ? '실시간 동기화를 시작했어요' : '연결하지 못했어요');
  });

  body.querySelector('[data-demo]').addEventListener('click', async () => {
    const ok = await confirmSheet({
      title: '데모 모드로 전환',
      message: '이 기기의 오프라인 저장소로 돌아갑니다. 지금 화면의 실시간 데이터는 서버에 그대로 남습니다.',
      okText: '전환',
      danger: false
    });
    if (!ok) return;
    saveConfig({ supabaseUrl: '', supabaseAnonKey: '' });
    await connect();
    toast('오프라인 데모 모드로 바꿨어요');
    sheet.close();
    openSettings();
  });

  body.querySelector('[data-export]').addEventListener('click', () => {
    const json = exportData();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const d = new Date();
    a.href = url;
    a.download = `우리노트-백업-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast('백업 파일을 내려받았어요');
  });

  const fileInput = body.querySelector('[data-file]');
  body.querySelector('[data-import]').addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const { count } = await importData(text);
      toast(`${count}개 항목을 가져왔어요`);
    } catch (err) {
      toast(err.message || '가져오지 못했어요');
    } finally {
      fileInput.value = '';
    }
  });

  body.querySelector('[data-reset]').addEventListener('click', async () => {
    const ok = await confirmSheet({
      title: '모두 지우기',
      message: state.mode === 'supabase'
        ? '이 방의 모든 장보기·할 일·일정·메모를 서버에서 지웁니다. 되돌릴 수 없어요.'
        : '이 기기의 모든 장보기·할 일·일정·메모를 지웁니다. 되돌릴 수 없어요.',
      okText: '모두 지우기'
    });
    if (!ok) return;
    await resetData();
    toast('모두 지웠어요');
    sheet.close();
  });

  return sheet;
}

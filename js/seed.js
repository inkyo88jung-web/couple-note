/**
 * 데모용 예시 데이터 (개인정보 없음 · 중립적인 생활 예시)
 * 처음 실행할 때 한 번만 채워집니다. 설정 > 데이터 비우기 로 지울 수 있습니다.
 */
import { todayISO, addDays } from './util.js';

const now = new Date().toISOString();
const t = todayISO();

function sh(titles) {
  return titles.map((v, i) => ({
    id: `seed-s-${i + 1}`,
    room_code: 'demo',
    title: v.title,
    category: v.category,
    qty: v.qty || '',
    memo: v.memo || '',
    done: !!v.done,
    done_at: v.done ? now : null,
    created_by: v.by,
    created_at: new Date(Date.now() - (titles.length - i) * 3600_000).toISOString(),
    updated_at: now
  }));
}

export function seedData(config) {
  const me = config?.userName || '남편';
  const you = config?.partnerName || '아내';

  const shopping_items = sh([
    { title: '우유', category: '유제품·계란', qty: '1팩 900ml', by: you },
    { title: '계란', category: '유제품·계란', qty: '30구', memo: '냉장 진열대', by: me },
    { title: '양파', category: '과일·채소', qty: '3개', by: you },
    { title: '대파', category: '과일·채소', qty: '한 단', by: me },
    { title: '두부', category: '가공·양념', qty: '2모', memo: '찌개용', by: you },
    { title: '주방 세제', category: '생활·기타', qty: '1통', by: me },
    { title: '휴지', category: '생활·기타', qty: '3팩', done: true, by: you },
    { title: '바나나', category: '과일·채소', qty: '한 송이', done: true, by: me }
  ]);

  const todos = [
    {
      title: '분리수거 내놓기',
      assignee: me,
      due_date: t,
      repeat: 'weekly',
      memo: '',
      done: false,
      by: me
    },
    {
      title: '집 앞 마트에서 장보기',
      assignee: '함께',
      due_date: addDays(t, 1),
      repeat: 'none',
      memo: '장보기 목록 보고 함께',
      done: false,
      by: you
    },
    {
      title: '정기 검진 예약 확인',
      assignee: you,
      due_date: addDays(t, 3),
      repeat: 'none',
      memo: '전화로 시간 확인',
      done: false,
      by: you
    },
    {
      title: '보일러 점검 신청',
      assignee: me,
      due_date: addDays(t, -2),
      repeat: 'none',
      memo: '',
      done: false,
      by: me
    },
    {
      title: '거실 전등 갈기',
      assignee: me,
      due_date: '',
      repeat: 'none',
      memo: 'LED 12W',
      done: false,
      by: me
    },
    {
      title: '욕실 청소',
      assignee: you,
      due_date: addDays(t, -1),
      repeat: 'monthly',
      memo: '',
      done: true,
      by: you
    }
  ].map((v, i) => ({
    id: `seed-t-${i + 1}`,
    room_code: 'demo',
    title: v.title,
    memo: v.memo,
    assignee: v.assignee,
    due_date: v.due_date || null,
    repeat: v.repeat,
    done: v.done,
    done_at: v.done ? now : null,
    created_by: v.by,
    created_at: new Date(Date.now() - (i + 1) * 7200_000).toISOString(),
    updated_at: now
  }));

  const events = [
    {
      title: '가족 저녁 식사',
      start_date: addDays(t, 2),
      end_date: '',
      all_day: false,
      start_time: '19:00',
      memo: '집에서',
      important: false
    },
    {
      title: '병원 예약',
      start_date: addDays(t, 5),
      end_date: '',
      all_day: false,
      start_time: '10:30',
      memo: '',
      important: true
    },
    {
      title: '대청소하는 날',
      start_date: addDays(t, 9),
      end_date: '',
      all_day: true,
      start_time: '',
      memo: '창틀까지',
      important: false
    }
  ].map((v, i) => ({
    id: `seed-e-${i + 1}`,
    room_code: 'demo',
    title: v.title,
    memo: v.memo,
    start_date: v.start_date,
    end_date: v.end_date || null,
    all_day: v.all_day,
    start_time: v.start_time || null,
    important: v.important,
    created_by: i === 1 ? you : me,
    created_at: new Date(Date.now() - (i + 2) * 5400_000).toISOString(),
    updated_at: now
  }));

  const notes = [
    {
      title: '이번 주 장보기 메모',
      body: '• 우유는 저지방으로\n• 계란은 30구\n• 두부는 찌개용 2모\n• 집 앞 마트에 없으면 온라인 주문',
      pinned: true,
      by: you
    },
    {
      title: '집안일 분담',
      body: '설거지 · 음식물 쓰레기 — 번갈아\n빨래 · 청소 — 주말에 함께\n분리수거 — 매주 수요일',
      pinned: true,
      by: me
    },
    {
      title: '와이파이 비밀번호',
      body: '공유기 뒷면 스티커 확인\nSSID: house-wifi',
      pinned: false,
      by: me
    }
  ].map((v, i) => ({
    id: `seed-n-${i + 1}`,
    room_code: 'demo',
    title: v.title,
    body: v.body,
    pinned: v.pinned,
    created_by: v.by,
    created_at: new Date(Date.now() - (i + 1) * 86400_000).toISOString(),
    updated_at: new Date(Date.now() - (i + 1) * 43200_000).toISOString()
  }));

  return { shopping_items, todos, events, notes };
}

# 우리 노트 · 커플 공유 노트

부부·커플이 함께 쓰는 **장보기 · 할 일 · 달력 · 메모** 웹앱(PWA)입니다.
빌드 없이 정적 파일만으로 동작해서 **GitHub Pages / Vercel / Cloudflare Pages** 어디에나 그대로 올릴 수 있습니다.

- 설치형 앱이 아니라 **폰 브라우저에서 홈 화면에 추가**해 앱처럼 쓰는 방식입니다. (Android Chrome · iOS Safari 모두 지원)
- 인터넷이 없어도 화면이 열리고, 기본은 **오프라인 데모 모드**(이 기기에만 저장)로 바로 동작합니다.
- Supabase 무료 프로젝트를 연결하면 **두 사람 폰이 실시간으로 같은 노트**를 봅니다.

---

## 1. 바로 실행해 보기

```bash
cd couple-note-app
python3 -m http.server 8080
# 브라우저에서 http://localhost:8080 열기
```

> `index.html` 을 파일로 직접 열면 ES Module 보안 정책 때문에 동작하지 않습니다. 반드시 위처럼 **로컬 서버**로 열어주세요.
> 폰에서 보려면 같은 와이파이에서 `http://<PC-IP>:8080` 으로 접속하면 됩니다.

## 2. 화면과 기능

| 탭 | 기능 |
| --- | --- |
| 🛒 **장보기** | 카테고리별 묶음, 빠른 추가(“우유 2개”처럼 수량 자동 인식), 수량·메모, 담은 사람 표시, 완료 시 취소선 + 아래로 이동, 완료 항목 비우기 |
| ✅ **할 일** | 담당자(나/상대/함께/없음), 기한(오늘·내일·이번 주말 빠른 선택), 반복(매일·매주·매월), 메모, 기한 지남/오늘/이번 주/그 이후/기한 없음 자동 묶음, 완료 시 다음 반복 자동 생성 |
| 📅 **달력** | 월간/주간 보기, 날짜별 일정·할 일 목록, 일정 추가·수정·삭제, 종일/시간, 여러 날 일정, 중요 일정 ★ 강조, 공휴일 표시(2026~2028) |
| 📝 **메모** | 자유 메모, 맨 위 고정(핀), 제목·본문 검색, 작성자·수정 시각 표시 |

공통

- 상단 **톱니바퀴 → 설정**에서 내 이름 / 상대 이름 / 방 코드 / Supabase 연결 상태를 확인·변경합니다.
- 모바일 하단 4탭 내비게이션, 안전 영역(iPhone 홈 인디케이터) 대응, 다크 UI 없이 따뜻한 크림·테라코타 톤.
- PWA: `manifest.webmanifest` + Service Worker(`sw.js`)로 홈 화면 추가 및 오프라인 열기 지원.

## 3. 파일 구조

```
couple-note-app/
├─ index.html               앱 셸 (헤더 · 뷰 · 하단 탭)
├─ manifest.webmanifest     PWA 매니페스트
├─ sw.js                    Service Worker (앱 셸 캐시)
├─ config.js                Supabase URL / anon key / 방 코드 / 이름 설정
├─ supabase_schema.sql      테이블 4개 + RLS + Realtime SQL
├─ css/style.css            전체 스타일
├─ icons/                   앱 아이콘 (SVG · PNG 192/512 · maskable)
└─ js/
   ├─ app.js                진입점, 라우팅, 헤더·배지 갱신
   ├─ store.js              상태 + CRUD + 설정 + 백업
   ├─ util.js               날짜·시트·토스트 등 공용 도구
   ├─ holidays.js           공휴일 표
   ├─ seed.js               첫 실행 예시 데이터 (개인정보 없음)
   ├─ adapters/local.js     LocalStorage 어댑터 (데모)
   ├─ adapters/supabase.js  Supabase REST + Realtime 어댑터
   └─ views/                shopping · todos · calendar · notes · settings
```

데이터 키 규칙(로컬 모드): `couple-note:data:v1:<방코드>` (탭별 테이블), 설정은 `couple-note:config:v1`.

## 4. 두 사람이 실시간으로 같이 쓰기 (Supabase)

1. [supabase.com](https://supabase.com) 에서 **New project** (무료 플랜, 리전은 Northeast Asia(Seoul) 권장).
2. **SQL Editor** 를 열고 이 저장소의 `supabase_schema.sql` 전체를 붙여넣고 **Run**.
3. **Project Settings → API** 에서 두 값을 복사합니다.
   - `Project URL` (예: `https://abcdefgh.supabase.co`)
   - `anon` `public` key
4. 앱 → **설정 → 실시간 동기화(Supabase)** 에 두 값을 붙여넣고 **연결하기**.
   - 상단 배지가 `데모` → `실시간` 으로 바뀌면 성공입니다.
5. **방 코드**를 확인하고, 상대 폰에서는 **설정 → 방 코드로 연결**에 같은 코드를 넣습니다.
   두 폰에서 같은 목록이 보이고, 한쪽에서 체크하면 다른 쪽에 바로 반영됩니다.

> `config.js` 에 직접 넣어 배포할 수도 있습니다. 다만 **공개 저장소에는 실제 키를 커밋하지 말고**,
> 배포 후 각 기기 설정 화면에서 입력하는 방법을 권합니다. (설정값은 그 기기의 브라우저에만 저장됩니다)

## 5. 배포

### GitHub Pages

이 저장소는 **`gh-pages` 브랜치**를 배포 소스로 씁니다.
(저장소 Settings → Pages → Source: `Deploy from a branch` / `gh-pages` / `/ (root)`)

```bash
# 수정한 뒤 배포까지
git add . && git commit -m "수정 내용"
git push origin main
git push origin main:gh-pages     # 배포 브랜치도 같이 갱신
```

1~2분 뒤 `https://<사용자>.github.io/<저장소>/` 에 반영됩니다.

### Vercel / Cloudflare Pages

- Vercel: **Add New → Project → 저장소 선택 → Framework Preset: Other → Deploy** (빌드 명령 없음, 출력 디렉터리 `.`)
- Cloudflare Pages: **Create a project → 저장소 연결 → Build command 없음 → Build output directory `/`**

## 6. 데이터 구조

| 테이블 | 주요 컬럼 |
| --- | --- |
| `shopping_items` | `title`, `category`, `qty`, `memo`, `done`, `done_at`, `created_by` |
| `todos` | `title`, `memo`, `assignee`, `due_date`, `repeat`, `done`, `done_at`, `created_by` |
| `events` | `title`, `memo`, `start_date`, `end_date`, `all_day`, `start_time`, `important`, `created_by` |
| `notes` | `title`, `body`, `pinned`, `created_by` |

- 모든 행은 `room_code` 로 방을 구분합니다.
- 앱은 supabase-js 의 모든 요청에 **`x-room-code` 헤더**를 붙이고, RLS 정책이 이 헤더로 방을 확인합니다.
- Realtime 은 `postgres_changes` + `room_code=eq.<방코드>` 필터로 구독합니다. (DELETE 필터를 위해 `REPLICA IDENTITY FULL` 설정)

## 7. 보안 참고

- `anon` key 는 공개되어도 되는 키이지만, 이 앱은 **방 코드 하나를 공유 비밀번호처럼** 씁니다.
  그래서 방 코드는 기본 8자리(혼동 문자 제외)로 생성되고, 설정에서 더 길게 바꿀 수 있습니다.
- RLS 는 **쓰기**를 방 코드로 제한하고, **읽기**는 Realtime 호환을 위해 헤더가 없을 때도 허용합니다.
  더 강한 격리가 필요하면 `supabase_schema.sql` 맨 아래의 “더 강한 보안” 주석을 참고하세요(이 경우 실시간 수신은 꺼집니다).
- 여러 가구가 함께 쓰는 서비스로 확장하려면 Supabase Auth(익명 로그인 + 구성원 테이블)로 바꾸는 것을 권합니다.
- 이 저장소에는 실제 개인정보·키가 들어 있지 않습니다. 예시 데이터도 중립적인 생활 예시입니다.

## 8. 알려진 제한

- 공휴일은 2026~2028년 주요 공휴일만 넣었고 **대체공휴일은 반영하지 않았습니다**. `js/holidays.js` 에 날짜를 추가하면 됩니다.
- 오프라인 모드에서는 기기별로 따로 저장되며, 두 기기 간 동기화는 되지 않습니다.
- 새 버전은 인터넷이 연결되어 있으면 다음 접속 때 자동으로 반영됩니다(오프라인이면 마지막으로 받은 화면이 열립니다).

## 9. 스크린샷

`screenshots/` 폴더에 모바일 화면(390×844) 캡처가 있습니다.

| 장보기 | 할 일 | 달력 | 메모 |
| --- | --- | --- | --- |
| ![](screenshots/01-shopping.png) | ![](screenshots/03-todos.png) | ![](screenshots/05-calendar.png) | ![](screenshots/09-notes.png) |

## 10. 라이선스

개인용으로 자유롭게 수정해서 쓰세요. (MIT)

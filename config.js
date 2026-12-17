/**
 * 우리 노트 · 환경 설정
 * -------------------------------------------------------------
 * 1) 지금 바로 써보기 (오프라인 데모)
 *    - 아래 값을 비워두면 이 기기의 브라우저 저장소(LocalStorage)에만 저장됩니다.
 *    - 두 사람 폰에서 각각 쓰는 데모이며, 서로 실시간 공유는 되지 않습니다.
 *
 * 2) 두 사람 폰에서 실시간으로 같이 쓰기 (Supabase)
 *    - supabase.com 에서 무료 프로젝트를 만들고
 *      [Project Settings > API] 의 Project URL / anon public key 를 아래에 넣습니다.
 *    - supabase_schema.sql 을 SQL Editor 에서 한 번 실행합니다.
 *    - roomCode 는 두 사람이 똑같이 쓰는 방 코드입니다. (앱 설정 화면에서도 입력/확인 가능)
 *      남에게 보이면 안 되는 값이므로 추측하기 어려운 긴 코드를 쓰세요.
 *
 *    ※ 설정 화면에서 입력한 값은 이 기기에 저장되어 이 파일보다 우선합니다.
 *      (배포 후에도 코드 수정 없이 연결할 수 있게 하기 위해서입니다.)
 *
 *    ※ anon key 는 공개되어도 되는 키지만, 이 저장소를 공개 배포할 때는
 *      실제 값을 커밋하지 말고 앱 설정 화면에서 입력하는 방법을 권합니다.
 */
export const APP_CONFIG = {
  // Supabase (비워두면 오프라인 데모 모드)
  supabaseUrl: 'https://pngaeeomlutyvrixmytv.supabase.co',
  supabaseAnonKey: 'sb_publishable_hx2pb1Z6_YQmZZZ8ymcwuw_FdZ3r2xZ',

  // 방(커플) 코드 — 비워두면 기기에서 자동 생성합니다.
  // 두 폰에서 같은 값을 쓰면 같은 노트를 봅니다.
  roomCode: '',

  // 이름 — 설정 화면에서 바꿀 수 있습니다.
  userName: '남편',
  partnerName: '아내',

  // 화면에 표시할 앱 이름
  appName: '우리 노트',

  // Supabase JS (ESM) — 필요할 때만 불러옵니다.
  supabaseCdn: 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm',

  // 처음 실행할 때 예시 데이터 넣기
  seedDemoData: true
};

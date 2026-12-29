# StreamAlert (치지직 라이브 알림 MVP)

서버 없이 **Vercel + Supabase + Web Push(PWA)**로 동작하는 스트리머 라이브 알림 웹 앱 MVP입니다.

## 폴더 구조
- `supabase/schema.sql` — DB 테이블 및 RLS 정책
- `public/manifest.json`, `public/sw.js` — PWA 설정 및 웹 푸시 Service Worker
- `src/lib/chzzk.ts` — 치지직 채널/라이브 상태 조회 유틸
- `src/app/api/cron/chzzk/route.ts` — 5분마다 고유 방송인만 체크해 구독자에게 푸시 발송
- `src/app/api/push/subscribe/route.ts` — 브라우저 푸시 구독 정보 저장
- `src/app/page.tsx` — 로그인, 푸시 허용, 치지직 채널 추가/구독 UI

## 빠른 시작

### 1) 패키지 설치
> Windows PowerShell에서 `npm.ps1` 실행 정책 오류가 날 경우 `npm.cmd`를 사용하세요.
```bash
npm.cmd install
```

### 2) VAPID 키 생성 (웹 푸시용)
```bash
npm.cmd run generate:vapid
```

### 3) Supabase 설정
1. [Supabase](https://supabase.com/)에서 무료 프로젝트 생성
2. **SQL Editor**에서 `supabase/schema.sql` 전체 실행
3. **Project Settings → API**에서 URL, anon key, service_role key 확인

### 4) 환경변수 설정
`.env.example`을 복사해 `.env.local`을 만들고 값을 채워 넣습니다.

### 5) 로컬 실행
```bash
npm.cmd run dev
```

### 6) 배포 (Vercel)
GitHub에 올린 뒤 Vercel에 연결하고, `.env.local`의 환경변수를 그대로 등록하면 `vercel.json`의 크론 설정으로 `/api/cron/chzzk`가 주기적으로 실행됩니다.

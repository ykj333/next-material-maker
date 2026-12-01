# 생성형 AI 교재교구 제작 인터페이스

Next.js 버전의 유아 교재교구 생성 실습 앱입니다.

## 실행

```bash
npm install
npm run dev
```

## 환경변수

`.env.local.example`을 기준으로 `.env.local`을 만들고 값을 채웁니다.

```bash
OPENAI_API_KEY=...
OPENAI_IMAGE_MODEL=gpt-image-2.6-sunburst
OPENAI_TEXT_MODEL=gpt-5
```

API 키는 `app/api/generate-material/route.ts`에서만 읽으며 클라이언트 번들에 포함되지 않습니다.

이미지 생성은 서명된 HttpOnly 쿠키로 식별한 브라우저마다 하루 3회로 제한합니다. 화면에는 `하루 제한- x회/3회`가 표시되며 한국 시간 자정에 초기화됩니다. 쿠키 삭제나 다른 브라우저 사용 시 새 기기로 처리됩니다.

`IMAGE_QUOTA_URL`, `IMAGE_QUOTA_SECRET`은 서버 전용 환경변수입니다. Supabase의 `supabase/material-image-quota.sql`과 `supabase/functions/material-image-quota/index.js`가 동시 요청 제한과 실패 시 사용량 복구를 처리합니다. 함수의 인증키 검증 해시는 `IMAGE_QUOTA_SECRET`의 SHA-256 값과 일치해야 합니다. 쿼터 저장소를 사용할 수 없으면 이미지 생성을 차단합니다.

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

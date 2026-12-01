import OpenAI from "openai";
import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { deviceIdentity, imageQuota } from "@/lib/image-quota";
import { orchestrateMaterial, validateMaterialRequest } from "@/lib/agents/orchestrator";
import type { GeneratedMaterial, MaterialRequest } from "@/lib/agents/types";

export const runtime = "nodejs";
export const maxDuration = 180;

function localFallbackText(request: MaterialRequest, prompt: string): string {
  const age = request.age === "mixed" ? "혼합 연령" : `만 ${request.age}세`;

  if (request.materialType === "storybook") {
    return [
      `제목: ${request.topic}의 하루`,
      "",
      `${age} 유아가 ${request.goal}을 경험하도록 6쪽 그림책으로 구성합니다.`,
      "1쪽: 오늘은 새로운 것을 찾아보는 날이에요.",
      `2쪽: 친구들이 ${request.topic}을 가까이에서 살펴보았어요.`,
      "3쪽: 하나씩 만져 보고, 냄새 맡고, 소리를 들어 보았어요.",
      "4쪽: 친구는 자기 생각을 짧은 말로 이야기했어요.",
      "5쪽: 모두의 생각이 모이자 더 재미있는 놀이가 되었어요.",
      "6쪽: 내일도 함께 관찰하고 만들어 보기로 했어요.",
      "",
      "교사 질문: 무엇을 먼저 보았나요? 친구와 함께하면 무엇이 달라졌나요?",
      "확장 활동: 장면 카드 순서 맞추기, 가장 좋았던 장면 그리기",
      "",
      `사용한 서브 에이전트 프롬프트 요약: ${prompt.split("\n").slice(0, 2).join(" ")}`
    ].join("\n");
  }

  if (request.materialType === "flashcard") {
    return [
      `제목: ${request.topic} 그림 카드 8장`,
      "",
      "카드 1-4: 핵심 낱말과 대표 그림",
      "카드 5-8: 행동, 소리, 색, 모양으로 분류하는 확장 카드",
      "놀이 방법: 같은 특징 찾기, 두 장 골라 말하기, 교사 질문에 맞는 카드 들기",
      "관찰 포인트: 낱말 이해, 차례 지키기, 짧은 문장으로 설명하기"
    ].join("\n");
  }

  return [
    `제목: ${request.topic} 활동지`,
    "",
    "활동 1: 같은 그림 찾기",
    "활동 2: 어울리는 것끼리 선으로 연결하기",
    "활동 3: 가장 마음에 드는 장면 색칠하기",
    "교사용 진행 문장: 천천히 살펴보고 같은 점을 찾아볼까요?",
    "관찰 포인트: 시각 변별, 소근육 조절, 자기 생각 말하기"
  ].join("\n");
}

async function generateOpenAIText(openai: OpenAI, prompt: string): Promise<string> {
  const textModel = process.env.OPENAI_TEXT_MODEL || "gpt-5";
  const response = await openai.responses.create({
    model: textModel,
    input: [
      {
        role: "system",
        content: "너는 한국 유아교육 교재교구 제작 전문가다. 결과는 교사가 바로 활용할 수 있도록 간결한 한국어 문서로 작성한다."
      },
      {
        role: "user",
        content: prompt
      }
    ]
  });

  return response.output_text || "생성된 텍스트가 없습니다.";
}

async function generateOpenAIImage(openai: OpenAI, prompt: string, imageModel: string): Promise<string | null> {
  const image = await openai.images.generate({
    model: imageModel,
    prompt,
    size: "1024x1024",
    quality: "medium",
    n: 1
  });

  const base64 = image.data?.[0]?.b64_json;
  return base64 ? `data:image/png;base64,${base64}` : null;
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) {
    return NextResponse.json({ error: "허용되지 않은 요청입니다." }, { status: 403 });
  }
  let materialRequest: MaterialRequest;
  try {
    const body = (await request.json()) as Partial<MaterialRequest>;
    materialRequest = validateMaterialRequest(body);
  } catch {
    return NextResponse.json({ error: "교구 유형, 주제, 연령, 수업 목표를 확인해 주세요." }, { status: 400 });
  }
  try {
    const device = await deviceIdentity();
    if (!device) return NextResponse.json({ error: "페이지를 새로고침해 하루 사용량을 확인해 주세요." }, { status: 428 });
    if (!process.env.OPENAI_API_KEY) {
      return NextResponse.json({ error: "이미지 생성 서비스를 준비 중입니다. 잠시 후 다시 시도해 주세요." }, { status: 503 });
    }
    const blueprint = await orchestrateMaterial(materialRequest);
    const textModel = process.env.OPENAI_TEXT_MODEL || "gpt-5";
    const imageModel = process.env.OPENAI_IMAGE_MODEL || "gpt-image-2.6-sunburst";

    const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY, maxRetries: 0, timeout: 150000 });
    const requestId = randomUUID();
    const quota = await imageQuota("reserve", device, requestId);
    if (!quota.allowed) {
      return NextResponse.json({ error: "오늘의 이미지 생성 한도 3회를 모두 사용했습니다. 한국 시간 자정 이후 다시 이용해 주세요.", quota }, { status: 429, headers: { "Cache-Control": "private, no-store", "Retry-After": String(Math.max(1, Math.ceil((Date.parse(quota.resetAt) - Date.now()) / 1000))) } });
    }
    const [text, image] = await Promise.allSettled([
      generateOpenAIText(openai, blueprint.prompt),
      generateOpenAIImage(openai, blueprint.imagePrompt, imageModel)
    ]);
    if (image.status === "rejected" || !image.value) {
      const restoredQuota = await imageQuota("release", device, requestId);
      return NextResponse.json({ error: "이미지 생성에 실패했습니다. 사용 횟수가 복구되었으니 다시 시도해 주세요.", quota: restoredQuota }, { status: 502, headers: { "Cache-Control": "private, no-store" } });
    }

    const result: GeneratedMaterial = {
      ...blueprint,
      prompt: text.status === "fulfilled" ? text.value : localFallbackText(materialRequest, blueprint.prompt),
      imageDataUrl: image.value,
      modelUsed: { text: text.status === "fulfilled" ? textModel : "local-fallback", image: imageModel },
      source: "openai",
      ...(text.status === "rejected" ? { note: "이미지는 생성되었으며, 교사용 글은 기본 안내로 제공됩니다." } : {})
    };

    const currentQuota = await imageQuota("status", device).catch(() => quota);
    return NextResponse.json({ ...result, quota: currentQuota }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return NextResponse.json({ error: "생성 서비스를 이용할 수 없습니다. 잠시 후 다시 시도해 주세요." }, { status: 503, headers: { "Cache-Control": "private, no-store" } });
  }
}

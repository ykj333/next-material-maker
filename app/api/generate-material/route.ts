import OpenAI from "openai";
import { NextResponse } from "next/server";
import { orchestrateMaterial, validateMaterialRequest } from "@/lib/agents/orchestrator";
import type { GeneratedMaterial, MaterialRequest } from "@/lib/agents/types";

export const runtime = "nodejs";

function localFallbackImage(title: string): string {
  const svg = `
  <svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
    <rect width="1024" height="1024" fill="#f7efe1"/>
    <rect x="96" y="96" width="832" height="832" rx="28" fill="#fffaf0" stroke="#1f2933" stroke-width="10"/>
    <path d="M210 660 C340 520, 470 720, 620 560 S790 500, 836 646" fill="none" stroke="#0f766e" stroke-width="18" stroke-linecap="round"/>
    <circle cx="340" cy="365" r="80" fill="#f4a261" stroke="#1f2933" stroke-width="10"/>
    <rect x="506" y="300" width="210" height="150" rx="24" fill="#9fd3c7" stroke="#1f2933" stroke-width="10"/>
    <path d="M250 780 H775" stroke="#1f2933" stroke-width="10" stroke-linecap="round"/>
    <text x="512" y="845" text-anchor="middle" font-size="46" font-family="Arial, sans-serif" fill="#1f2933">${title.slice(0, 16)}</text>
  </svg>`;

  return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
}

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

function sanitizeError(error: unknown): string {
  const message = error instanceof Error ? error.message : "OpenAI 호출 중 오류가 발생했습니다.";

  if (message.toLowerCase().includes("api key")) {
    return "OpenAI API 키를 확인해 주세요.";
  }

  return message.replace(/sk-[A-Za-z0-9_-]+/g, "sk-***");
}

function buildFallbackResult(materialRequest: MaterialRequest, blueprint: Awaited<ReturnType<typeof orchestrateMaterial>>, note: string): GeneratedMaterial {
  return {
    ...blueprint,
    prompt: localFallbackText(materialRequest, blueprint.prompt),
    imageDataUrl: localFallbackImage(blueprint.title),
    modelUsed: { text: "local-fallback", image: "local-fallback" },
    source: "local-fallback",
    note
  };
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

async function generateOpenAIImage(openai: OpenAI, prompt: string): Promise<string | null> {
  const imageModel = process.env.OPENAI_IMAGE_MODEL || "gpt-image-2";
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
  try {
    const body = (await request.json()) as Partial<MaterialRequest>;
    const materialRequest = validateMaterialRequest(body);
    const blueprint = await orchestrateMaterial(materialRequest);
    const textModel = process.env.OPENAI_TEXT_MODEL || "gpt-5";
    const imageModel = process.env.OPENAI_IMAGE_MODEL || "gpt-image-2";

    if (!process.env.OPENAI_API_KEY) {
      return NextResponse.json(buildFallbackResult(materialRequest, blueprint, "OPENAI_API_KEY가 없어 로컬 예시 결과를 반환했습니다."));
    }

    const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    let generatedText: string;
    let generatedImage: string | null;

    try {
      [generatedText, generatedImage] = await Promise.all([
        generateOpenAIText(openai, blueprint.prompt),
        generateOpenAIImage(openai, blueprint.imagePrompt)
      ]);
    } catch (openAIError) {
      return NextResponse.json(buildFallbackResult(materialRequest, blueprint, `${sanitizeError(openAIError)} 로컬 예시 결과를 반환했습니다.`));
    }

    const result: GeneratedMaterial = {
      ...blueprint,
      prompt: generatedText,
      imageDataUrl: generatedImage,
      modelUsed: { text: textModel, image: imageModel },
      source: "openai"
    };

    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json({ error: sanitizeError(error) }, { status: 400 });
  }
}

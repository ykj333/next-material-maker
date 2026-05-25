import { materialCatalog } from "./catalog";
import { runFlashcardAgent } from "./flashcard-agent";
import { runStorybookAgent } from "./storybook-agent";
import { runWorksheetAgent } from "./worksheet-agent";
import type { AgentTreeNode, MaterialBlueprint, MaterialRequest } from "./types";

function buildAgentTree(request: MaterialRequest): AgentTreeNode {
  const typeLabel = materialCatalog[request.materialType].label;

  return {
    id: "root-orchestrator",
    label: "루트 오케스트레이터",
    role: "요청 검증, 단계 분배, 결과 통합",
    status: "complete",
    children: [
      {
        id: "curriculum-agent",
        label: "교육과정 에이전트",
        role: "연령, 목표, 교실 활용 조건 정리",
        status: "complete"
      },
      {
        id: `${request.materialType}-agent`,
        label: `${typeLabel} 제작 에이전트`,
        role: "유형별 교구 구조와 교사용 안내 생성",
        status: "complete"
      },
      {
        id: "drawing-card-agent",
        label: "드로잉 카드 에이전트",
        role: "GPT-IMAGE2용 대표 그림 프롬프트 생성",
        status: "complete"
      },
      {
        id: "review-agent",
        label: "검수 에이전트",
        role: "유아 적합성, 인쇄 가능성, 과밀도 점검",
        status: "complete"
      }
    ]
  };
}

export async function orchestrateMaterial(request: MaterialRequest): Promise<MaterialBlueprint> {
  const catalogItem = materialCatalog[request.materialType];
  const typeResult =
    request.materialType === "storybook"
      ? await runStorybookAgent(request)
      : request.materialType === "flashcard"
        ? runFlashcardAgent(request)
        : runWorksheetAgent(request);

  return {
    title: `${request.topic} ${catalogItem.label} 교재교구`,
    summary: `${catalogItem.tone} 기준으로 ${catalogItem.short}를 생성합니다.`,
    typeLabel: catalogItem.label,
    prompt: typeResult.prompt,
    imagePrompt: typeResult.imagePrompt,
    sections: [
      {
        heading: "오케스트레이션",
        items: ["루트 에이전트가 요청을 분석", "교육과정 에이전트가 연령과 목표 정리", `${catalogItem.label} 서브 에이전트가 교구 설계`, "드로잉 카드 에이전트가 이미지 프롬프트 생성"]
      },
      ...typeResult.sections
    ],
    agentTree: buildAgentTree(request)
  };
}

export function validateMaterialRequest(input: Partial<MaterialRequest>): MaterialRequest {
  if (!input.materialType || !["storybook", "flashcard", "worksheet"].includes(input.materialType)) {
    throw new Error("교재교구 유형을 선택해 주세요.");
  }

  if (!input.topic || input.topic.trim().length < 2) {
    throw new Error("주제를 2글자 이상 입력해 주세요.");
  }

  if (!input.age || !["3", "4", "5", "mixed"].includes(input.age)) {
    throw new Error("대상 연령을 선택해 주세요.");
  }

  if (!input.goal || input.goal.trim().length < 3) {
    throw new Error("수업 목표를 입력해 주세요.");
  }

  return {
    materialType: input.materialType,
    topic: input.topic.trim(),
    age: input.age,
    style: input.style && ["drawing-card", "watercolor", "crayon", "paper-cut"].includes(input.style) ? input.style : "drawing-card",
    goal: input.goal.trim(),
    constraints: input.constraints?.trim()
  };
}

import { readFile } from "node:fs/promises";
import path from "node:path";
import type { MaterialBlueprint, MaterialRequest } from "./types";

const skillPath = path.join(process.cwd(), "lib", "prompts", "story_skill.md");

export async function runStorybookAgent(request: MaterialRequest): Promise<Pick<MaterialBlueprint, "prompt" | "imagePrompt" | "sections">> {
  const storySkill = await readFile(skillPath, "utf8");

  const prompt = [
    "너는 유아교육 그림책 교재교구 제작 서브 에이전트다.",
    "아래 story_skill.md 지침을 반드시 따르며 한국어로 작성한다.",
    storySkill,
    "",
    `주제: ${request.topic}`,
    `대상: ${request.age === "mixed" ? "혼합 연령" : `만 ${request.age}세`}`,
    `수업 목표: ${request.goal}`,
    request.constraints ? `추가 조건: ${request.constraints}` : "",
    "최종 산출물: 6쪽 그림책 구성, 쪽별 문장, 쪽별 장면 설명, 교사 질문, 확장 활동."
  ]
    .filter(Boolean)
    .join("\n");

  const imagePrompt = [
    "A printable Korean preschool storybook drawing card.",
    `Topic: ${request.topic}.`,
    `Style: ${request.style}, warm hand-drawn classroom material.`,
    "Create one representative cover card with simple composition, bold outlines, gentle colors, large blank margin for Korean title text, no tiny text."
  ].join(" ");

  return {
    prompt,
    imagePrompt,
    sections: [
      {
        heading: "그림책 설계 기준",
        items: ["6쪽 구성", "쪽별 문장 1-2개", "읽기 전후 질문 포함", "드로잉 카드형 대표 그림 생성"]
      },
      {
        heading: "교실 활용",
        items: ["소그룹 읽기", "장면 순서 맞추기", "말풍선 따라 말하기", "확장 미술 활동"]
      }
    ]
  };
}

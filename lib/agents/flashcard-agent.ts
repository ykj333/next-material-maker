import type { MaterialBlueprint, MaterialRequest } from "./types";

export function runFlashcardAgent(request: MaterialRequest): Pick<MaterialBlueprint, "prompt" | "imagePrompt" | "sections"> {
  const prompt = [
    "너는 유아교육 그림 카드 교구 제작 서브 에이전트다.",
    `주제 "${request.topic}"로 ${request.age === "mixed" ? "혼합 연령" : `만 ${request.age}세`} 유아용 그림 카드 8장을 설계한다.`,
    `수업 목표: ${request.goal}`,
    request.constraints ? `추가 조건: ${request.constraints}` : "",
    "각 카드는 앞면 낱말, 그림 설명, 뒷면 교사 질문, 놀이 방법을 포함한다.",
    "출력은 교사가 바로 인쇄 전 점검할 수 있는 목록형 한국어 결과로 작성한다."
  ]
    .filter(Boolean)
    .join("\n");

  const imagePrompt = [
    "A set of preschool flashcard drawing cards arranged as a neat 2x2 preview.",
    `Theme: ${request.topic}.`,
    `Visual style: ${request.style}, clear icon-like hand drawing, thick outline, cheerful but not crowded.`,
    "No readable text, classroom printable material, white paper background."
  ].join(" ");

  return {
    prompt,
    imagePrompt,
    sections: [
      {
        heading: "카드 구성",
        items: ["그림 카드 8장", "앞면 낱말", "뒷면 질문", "분류 놀이와 기억 놀이 안내"]
      },
      {
        heading: "난이도 조절",
        items: ["만 3세는 4장부터 시작", "만 4세는 짝 찾기", "만 5세는 설명 말하기까지 확장"]
      }
    ]
  };
}

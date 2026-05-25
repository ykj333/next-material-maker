import type { MaterialBlueprint, MaterialRequest } from "./types";

export function runWorksheetAgent(request: MaterialRequest): Pick<MaterialBlueprint, "prompt" | "imagePrompt" | "sections"> {
  const prompt = [
    "너는 유아교육 인쇄 활동지 제작 서브 에이전트다.",
    `주제 "${request.topic}"로 ${request.age === "mixed" ? "혼합 연령" : `만 ${request.age}세`} 유아용 활동지를 설계한다.`,
    `수업 목표: ${request.goal}`,
    request.constraints ? `추가 조건: ${request.constraints}` : "",
    "찾기, 연결하기, 색칠하기 중 3개 활동을 구성하고, 교사용 진행 문장과 관찰 포인트를 포함한다.",
    "출력은 A4 한 장으로 옮기기 쉬운 한국어 섹션 구조로 작성한다."
  ]
    .filter(Boolean)
    .join("\n");

  const imagePrompt = [
    "A printable preschool worksheet drawing card.",
    `Theme: ${request.topic}.`,
    `Visual style: ${request.style}, black-and-white friendly line drawing with a few soft accent colors.`,
    "Include simple shapes, matching paths, coloring areas, spacious layout, no tiny text."
  ].join(" ");

  return {
    prompt,
    imagePrompt,
    sections: [
      {
        heading: "활동지 구성",
        items: ["찾기 활동", "선으로 연결하기", "색칠하기", "교사용 관찰 포인트"]
      },
      {
        heading: "인쇄 기준",
        items: ["A4 세로형", "큰 여백", "색칠 가능한 선화", "유아가 한 번에 이해하는 지시문"]
      }
    ]
  };
}

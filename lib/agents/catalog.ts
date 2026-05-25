import type { MaterialType } from "./types";

export const materialCatalog: Record<
  MaterialType,
  {
    label: string;
    short: string;
    badge: string;
    tone: string;
  }
> = {
  storybook: {
    label: "그림책",
    short: "장면과 문장으로 이어지는 6쪽 그림책",
    badge: "story_skill.md",
    tone: "반복 문장, 따뜻한 정서, 페이지별 상호작용"
  },
  flashcard: {
    label: "그림 카드",
    short: "개념을 빠르게 익히는 드로잉 카드 세트",
    badge: "8 cards",
    tone: "선명한 대상, 짧은 낱말, 놀이형 질문"
  },
  worksheet: {
    label: "활동지",
    short: "찾기, 연결하기, 색칠하기 중심의 인쇄 활동지",
    badge: "print-ready",
    tone: "낮은 난이도, 교사용 안내, 관찰 가능한 목표"
  }
};

export type MaterialType = "storybook" | "flashcard" | "worksheet";

export type MaterialRequest = {
  materialType: MaterialType;
  topic: string;
  age: "3" | "4" | "5" | "mixed";
  style: "drawing-card" | "watercolor" | "crayon" | "paper-cut";
  goal: string;
  constraints?: string;
};

export type AgentTreeNode = {
  id: string;
  label: string;
  role: string;
  status: "planned" | "running" | "complete";
  children?: AgentTreeNode[];
};

export type MaterialBlueprint = {
  title: string;
  summary: string;
  typeLabel: string;
  prompt: string;
  imagePrompt: string;
  sections: Array<{
    heading: string;
    items: string[];
  }>;
  agentTree: AgentTreeNode;
};

export type GeneratedMaterial = MaterialBlueprint & {
  imageDataUrl: string | null;
  modelUsed: {
    text: string;
    image: string;
  };
  source: "openai" | "local-fallback";
  note?: string;
};

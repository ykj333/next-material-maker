"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { BookOpen, Check, ClipboardList, Copy, Download, Layers, Loader2, Network, Sparkles, Wand2 } from "lucide-react";
import type { AgentTreeNode, GeneratedMaterial, MaterialRequest, MaterialType } from "@/lib/agents/types";
import type { ImageQuota } from "@/lib/quota-types";

const materialOptions: Array<{
  value: MaterialType;
  label: string;
  description: string;
  Icon: typeof BookOpen;
}> = [
  { value: "storybook", label: "그림책", description: "story_skill.md 기반 6쪽 그림책", Icon: BookOpen },
  { value: "flashcard", label: "그림 카드", description: "8장 카드 세트", Icon: Layers },
  { value: "worksheet", label: "활동지", description: "찾기, 연결, 색칠 활동", Icon: ClipboardList }
];

const initialForm: MaterialRequest = {
  materialType: "storybook",
  topic: "봄에 피는 꽃",
  age: "4",
  style: "drawing-card",
  goal: "관찰한 것을 짧은 문장으로 말한다.",
  constraints: ""
};

function TreeNode({ node }: { node: AgentTreeNode }) {
  return (
    <li>
      <div className="treeNode">
        <span className="treeDot" />
        <div>
          <strong>{node.label}</strong>
          <p>{node.role}</p>
        </div>
      </div>
      {node.children?.length ? (
        <ul>
          {node.children.map((child) => (
            <TreeNode key={child.id} node={child} />
          ))}
        </ul>
      ) : null}
    </li>
  );
}

export default function Home() {
  const [mounted, setMounted] = useState(false);
  const [form, setForm] = useState<MaterialRequest>(initialForm);
  const [result, setResult] = useState<GeneratedMaterial | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [quota, setQuota] = useState<ImageQuota | null>(null);
  const [quotaError, setQuotaError] = useState("");

  const selectedOption = useMemo(() => materialOptions.find((option) => option.value === form.materialType), [form.materialType]);

  useEffect(() => {
    const id = window.setTimeout(() => setMounted(true), 0);
    return () => window.clearTimeout(id);
  }, []);

  useEffect(() => {
    let active = true;
    async function refreshQuota() {
      try {
        const response = await fetch("/api/quota-status", { cache: "no-store" });
        if (!response.ok) throw new Error();
        const status: ImageQuota = await response.json();
        if (active) {
          setQuota(status);
          setQuotaError("");
        }
      } catch {
        if (active) setQuotaError("사용량 확인 실패 · 잠시 후 다시 시도해 주세요.");
      }
    }
    void refreshQuota();
    window.addEventListener("focus", refreshQuota);
    const interval = window.setInterval(refreshQuota, 30000);
    return () => {
      active = false;
      window.removeEventListener("focus", refreshQuota);
      window.clearInterval(interval);
    };
  }, []);

  async function generateMaterial() {
    setLoading(true);
    setError("");
    setResult(null);

    try {
      const response = await fetch("/api/generate-material", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form)
      });
      const payload = await response.json();
      if (payload.quota) setQuota(payload.quota);

      if (!response.ok) {
        throw new Error(payload.error || "생성에 실패했습니다.");
      }

      setResult(payload);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "생성에 실패했습니다.");
    } finally {
      setLoading(false);
      void fetch("/api/quota-status", { cache: "no-store" })
        .then(async (response) => { if (response.ok) setQuota(await response.json()); })
        .catch(() => {});
    }
  }

  async function copyResult() {
    if (!result) return;
    await navigator.clipboard.writeText(result.prompt);
  }

  function downloadImage() {
    if (!result?.imageDataUrl) return;
    const link = document.createElement("a");
    link.href = result.imageDataUrl;
    link.download = `${result.title}.png`;
    link.click();
  }

  if (!mounted) {
    return <main className="shell" suppressHydrationWarning />;
  }

  return (
    <main className="shell">
      <section className="hero">
        <div>
          <p className="eyebrow">AI 활용 실습하기</p>
          <h1>생성형 AI 활용 실습 인터페이스</h1>
          <p className="heroText">
            교재교구 유형을 고르면 루트 오케스트레이터가 교육과정, 유형별 제작, 드로잉 카드, 검수 에이전트로 작업을 나눠 결과를 생성합니다.
          </p>
        </div>
        <div className="heroBadge" aria-label="agent orchestration">
          <Network size={34} />
          <span>Tree Agent</span>
        </div>
      </section>

      <section className="workspace">
        <aside className="controlPanel">
          <div className="panelHeader">
            <Sparkles size={22} />
            <h2>교구 생성</h2>
          </div>

          <div className="typeGrid" role="radiogroup" aria-label="교재교구 유형">
            {materialOptions.map(({ value, label, description, Icon }) => (
              <button
                className={form.materialType === value ? "typeButton selected" : "typeButton"}
                key={value}
                onClick={() => setForm((current) => ({ ...current, materialType: value }))}
                type="button"
              >
                <Icon size={24} />
                <span>{label}</span>
                <small>{description}</small>
              </button>
            ))}
          </div>

          <label>
            주제
            <input value={form.topic} onChange={(event) => setForm((current) => ({ ...current, topic: event.target.value }))} />
          </label>

          <div className="twoColumns">
            <label>
              연령
              <select value={form.age} onChange={(event) => setForm((current) => ({ ...current, age: event.target.value as MaterialRequest["age"] }))}>
                <option value="3">만 3세</option>
                <option value="4">만 4세</option>
                <option value="5">만 5세</option>
                <option value="mixed">혼합 연령</option>
              </select>
            </label>

            <label>
              그림 스타일
              <select value={form.style} onChange={(event) => setForm((current) => ({ ...current, style: event.target.value as MaterialRequest["style"] }))}>
                <option value="drawing-card">드로잉 카드</option>
                <option value="watercolor">수채화</option>
                <option value="crayon">크레용</option>
                <option value="paper-cut">종이 오리기</option>
              </select>
            </label>
          </div>

          <label>
            수업 목표
            <input value={form.goal} onChange={(event) => setForm((current) => ({ ...current, goal: event.target.value }))} />
          </label>

          <label>
            추가 조건
            <textarea value={form.constraints} onChange={(event) => setForm((current) => ({ ...current, constraints: event.target.value }))} placeholder="예: 실외 놀이와 연결, 인쇄용 여백 크게" />
          </label>

          <div className="quotaStatus" role="status" aria-live="polite">
            <strong>하루 제한- {quota ? `${quota.used}회/3회` : "확인 중/3회"}</strong>
            <small>이 브라우저 기준 · 한국 시간 자정 초기화</small>
            {quotaError ? <small className="errorText">{quotaError}</small> : null}
            {quota && quota.used >= quota.limit ? <small>오늘의 이미지 생성 한도를 모두 사용했습니다.</small> : null}
          </div>
          <button className="generateButton" onClick={generateMaterial} disabled={loading || !quota || !!quotaError || quota.used >= quota.limit} type="button">
            {loading ? <Loader2 className="spin" size={20} /> : <Wand2 size={20} />}
            <span>{loading ? "생성 중" : `${selectedOption?.label ?? "교구"} 생성`}</span>
          </button>

          {error ? <p className="errorText">{error}</p> : null}
        </aside>

        <section className="resultPanel" aria-live="polite">
          {!result && !loading ? (
            <div className="emptyState">
              <Wand2 size={36} />
              <h2>유형을 선택하고 교구를 생성하세요.</h2>
              <p>그림책은 서버에서 `story_skill.md`를 읽어 별도 서브 에이전트 프롬프트로 처리합니다.</p>
            </div>
          ) : null}

          {loading ? (
            <div className="emptyState">
              <Loader2 className="spin" size={38} />
              <h2>에이전트 트리가 작업을 나누는 중입니다.</h2>
              <p>텍스트 설계와 드로잉 카드 이미지 프롬프트를 준비합니다.</p>
            </div>
          ) : null}

          {result ? (
            <div className="resultLayout">
              <div className="resultHeader">
                <div>
                  <p className="eyebrow">{result.typeLabel}</p>
                  <h2>{result.title}</h2>
                  <p>{result.summary}</p>
                </div>
                <div className="actionRow">
                  <button onClick={copyResult} type="button" title="결과 복사">
                    <Copy size={18} />
                  </button>
                  <button onClick={downloadImage} type="button" title="그림 저장">
                    <Download size={18} />
                  </button>
                </div>
              </div>

              <div className="outputGrid">
                <article className="drawingCard">
                  {result.imageDataUrl ? <Image alt={`${result.title} 대표 그림`} src={result.imageDataUrl} width={1024} height={1024} unoptimized /> : <div className="imagePlaceholder">이미지 없음</div>}
                  <div>
                    <strong>드로잉 그림 카드</strong>
                    <span>{result.modelUsed.image}</span>
                  </div>
                </article>

                <article className="textOutput">
                  <pre>{result.prompt}</pre>
                </article>
              </div>

              <div className="metaGrid">
                {result.sections.map((section) => (
                  <article key={section.heading} className="miniPanel">
                    <h3>{section.heading}</h3>
                    <ul>
                      {section.items.map((item) => (
                        <li key={item}>
                          <Check size={16} />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </article>
                ))}
              </div>

              <article className="treePanel">
                <div className="panelHeader">
                  <Network size={22} />
                  <h3>계층 트리 에이전트</h3>
                </div>
                <ul className="tree">
                  <TreeNode node={result.agentTree} />
                </ul>
              </article>

              {result.note ? <p className="noteText">{result.note}</p> : null}
            </div>
          ) : null}
        </section>
      </section>
    </main>
  );
}

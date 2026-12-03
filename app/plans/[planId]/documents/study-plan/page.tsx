import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { loadPlanKarte } from "@/lib/planChat";
import { formatLastUpdated } from "@/lib/planActivity";
import { buildStudyPlanView } from "@/lib/studyPlanView";
import { canGenerateStudyPlan } from "@/lib/studyPlanPrompt";
import { parseStudyPlanContent } from "@/lib/studyPlanGenerator";
import { type PlanDocumentType } from "@/lib/planDocuments";
import { DOCUMENT_ROLE_DEFINITIONS } from "@/lib/documentRoles";
import DocumentDetailShell from "@/components/DocumentDetailShell";
import DocumentStateCard from "@/components/DocumentStateCard";
import StudyPlanGenerator from "@/components/StudyPlanGenerator";

export const metadata: Metadata = {
  title: "Study Plan",
};

/** このpageが扱うdocument typeを固定する。 */
const DOCUMENT_TYPE: PlanDocumentType = "study_plan";

interface StudyPlanPageProps {
  params: Promise<{ planId: string }>;
}

type PlanDocumentRow = {
  id: string;
  type: string;
  title: string;
  content: unknown;
  updated_at: string;
  created_at: string;
};

/**
 * Study Plan の詳細画面（Step 22）。app/plans/[planId]/documents/my-note/page.tsx を
 * 第一参考にした構成:
 * - このServer Componentが login確認・Plan所有者確認・plan_documents(type=study_plan)取得・
 *   Karte読み込み → buildStudyPlanView → canGenerateStudyPlan までを行う。
 * - Karte / StudyPlanView そのものはClientへ渡さず、planId・canGenerate・（保存済みなら）
 *   本文と更新日だけを Client Component（components/StudyPlanGenerator.tsx）へ渡す。
 * - 生成・保存・生成可否の最終判定は API 側（/api/documents/study-plan）でもう一度行われる
 *   （UI側の canGenerate は一次防御）。
 *
 * My Note detail との違い:
 * - 参照する type と view/prompt/component が study_plan 用。
 * - 共有UI（ParentExplanationShare / document_shares）は一切出さない。Study Plan は private。
 * - ページの地・最大幅・余白・戻る導線・タイトルまわりは DocumentDetailShell が 1 か所で持つ。
 * - proposal / 候補校カード / schools data / School Comparison UI は一切出さない。
 */
export default async function StudyPlanPage({ params }: StudyPlanPageProps) {
  const { planId } = await params;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: plan } = await supabase
    .from("plans")
    .select("id, title")
    .eq("id", planId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!plan) {
    notFound();
  }

  const { data: doc, error: docError } = await supabase
    .from("plan_documents")
    .select("id, type, title, content, updated_at, created_at")
    .eq("plan_id", planId)
    .eq("type", DOCUMENT_TYPE)
    .maybeSingle();

  const row = doc as PlanDocumentRow | null;
  const parsedContent = row ? parseStudyPlanContent(row.content) : null;

  // 生成可否の一次防御。保存済み document があっても「作り直す」で使うため毎回算出する
  // （Karte・StudyPlanView は Client へ渡さない）。DBエラー時はUIを通常状態にしない。
  let canGenerate = false;
  if (!docError) {
    const karte = await loadPlanKarte(supabase, planId);
    canGenerate = canGenerateStudyPlan(buildStudyPlanView(karte));
  }

  const roleDef = DOCUMENT_ROLE_DEFINITIONS.study_plan;
  const lastUpdated =
    parsedContent && row?.updated_at ? formatLastUpdated(row.updated_at) : null;

  return (
    <DocumentDetailShell
      planId={planId}
      planTitle={plan.title}
      role={roleDef.role}
      title="Study Plan"
      description="現在考えている留学条件を整理したプランです。"
      lastUpdatedText={lastUpdated}
    >
      {docError ? (
        <DocumentStateCard
          title="Study Plan を読み込めませんでした。"
          description="しばらくしてから再度お試しください。"
        />
      ) : row && !parsedContent ? (
        <DocumentStateCard title="この Study Plan を表示できませんでした。" />
      ) : (
        <StudyPlanGenerator
          planId={planId}
          canGenerate={canGenerate}
          initialBody={parsedContent?.body}
        />
      )}
    </DocumentDetailShell>
  );
}

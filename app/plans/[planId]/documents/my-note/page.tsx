import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { loadPlanKarte } from "@/lib/planChat";
import { formatLastUpdated } from "@/lib/planActivity";
import { buildMyNoteBuckets } from "@/lib/myNoteBuckets";
import { loadPlanWorksheet } from "@/lib/planWorksheet";
import { canGenerateMyNote } from "@/lib/myNotePrompt";
import { parseMyNoteContent } from "@/lib/myNoteGenerator";
import { type PlanDocumentType } from "@/lib/planDocuments";
import { DOCUMENT_ROLE_DEFINITIONS } from "@/lib/documentRoles";
import DocumentDetailShell from "@/components/DocumentDetailShell";
import DocumentStateCard from "@/components/DocumentStateCard";
import MyNoteGenerator from "@/components/MyNoteGenerator";

export const metadata: Metadata = {
  title: "My Note",
};

/** このpageが扱うdocument typeを固定する。 */
const DOCUMENT_TYPE: PlanDocumentType = "my_note";

interface MyNotePageProps {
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
 * My Note の詳細画面（Step 18）。app/plans/[planId]/documents/parent-explanation/page.tsx を
 * 参考にした構成:
 * - このServer Componentが login確認・Plan所有者確認・plan_documents(type=my_note)取得・
 *   Karte / Worksheet 読み込み → buildMyNoteBuckets → canGenerateMyNote までを行う。
 * - Karte / MyNoteView そのものはClientへ渡さず、planId・canGenerate・（保存済みなら）
 *   本文と更新日だけを Client Component（components/MyNoteGenerator.tsx）へ渡す。
 * - 生成・保存・生成可否の最終判定は API 側（/api/documents/my-note）でもう一度行われる
 *   （UI側の canGenerate は一次防御）。
 *
 * parent_explanation との違い:
 * - canGenerate は保存済み document があっても算出する（「作り直す」ボタンの一次防御に使うため。
 *   parent_explanation は未生成時のみ算出していた）。
 * - 共有UI（ParentExplanationShare / document_shares）は一切出さない。My Note は private。
 *
 * ページの地・最大幅・余白・戻る導線・タイトルまわりは components/DocumentDetailShell.tsx が
 * 1 か所で持つ（資料ごとに決め直さない）。生成・保存・本文表示のロジックは変更していない。
 */
export default async function MyNotePage({ params }: MyNotePageProps) {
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
  const parsedContent = row ? parseMyNoteContent(row.content) : null;

  // 生成可否の一次防御。保存済み document があっても「作り直す」で使うため毎回算出する
  // （Karte・MyNoteView は Client へ渡さない）。DBエラー時はUIを通常状態にしない。
  let canGenerate = false;
  if (!docError) {
    const [karte, worksheet] = await Promise.all([
      loadPlanKarte(supabase, planId),
      loadPlanWorksheet(supabase, planId),
    ]);
    canGenerate = canGenerateMyNote(
      buildMyNoteBuckets(karte, worksheet.available ? (worksheet.row?.state ?? null) : null),
    );
  }

  const roleDef = DOCUMENT_ROLE_DEFINITIONS.my_note;
  const lastUpdated =
    parsedContent && row?.updated_at ? formatLastUpdated(row.updated_at) : null;

  return (
    <DocumentDetailShell
      planId={planId}
      planTitle={plan.title}
      role={roleDef.role}
      title="My Note"
      description="いまの自分の考えを、あとから読み返せる形で残します。"
      lastUpdatedText={lastUpdated}
    >
      {docError ? (
        <DocumentStateCard
          title="My Note を読み込めませんでした。"
          description="しばらくしてから再度お試しください。"
        />
      ) : row && !parsedContent ? (
        <DocumentStateCard title="この My Note を表示できませんでした。" />
      ) : (
        <MyNoteGenerator planId={planId} canGenerate={canGenerate} initialBody={parsedContent?.body} />
      )}
    </DocumentDetailShell>
  );
}

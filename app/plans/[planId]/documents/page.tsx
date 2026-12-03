import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { formatLastUpdated } from "@/lib/planActivity";
import { loadConsultationSheet } from "@/lib/consultationSheet";
import { planDocumentTypeLabel } from "@/lib/planDocuments";
import {
  DOCUMENT_ROLE_DEFINITIONS,
  type DocumentRoleKey,
} from "@/lib/documentRoles";
import MobileBrandHeader from "@/components/MobileBrandHeader";
import PlanBackLink from "@/components/PlanBackLink";
import DocumentsWorkspaceHeader from "@/components/DocumentsWorkspaceHeader";
import DocumentsSections, {
  OtherDocumentsList,
  type DocumentCardSpec,
  type OtherDocumentSpec,
} from "@/components/DocumentsSections";

export const metadata: Metadata = {
  title: "Documents",
};

interface PlanDocumentsPageProps {
  params: Promise<{ planId: string }>;
}

type PlanDocumentRow = {
  id: string;
  type: string;
  title: string;
  updated_at: string;
};

/** role key → detail route の slug。 */
const ROLE_ROUTE_SLUG: Record<DocumentRoleKey, string> = {
  my_note: "my-note",
  study_plan: "study-plan",
  school_comparison: "school-comparison",
  parent_explanation: "parent-explanation",
};

/**
 * Documents（route は /plans/[planId]/documents のまま）トップ。
 *
 * 位置づけ（試験的な再設計後）:
 *   Documents = 整理した情報から生まれた**資料**を作成・閲覧・編集・管理・共有する場所。
 *   希望・条件（Study Plan のグリッド）と School Comparison（候補校）は、
 *   「計画を具体化する」ための情報なので **My Plan** へ移した。
 *   My Plan = AI相談 / Worksheet で整理した情報を集約して編集する場所。
 *   この役割の違いを保つため、このページは plan_blueprint（My Plan の確定値）を読まない。
 *
 * 画面上の名称だけを Documents に変えており、**URL・内部の Karte データモデル・
 * Karte 関連 API・AI が参照する Karte 情報・各資料の生成 / 共有機能は一切変更していない**。
 *
 * 構成:
 *   ヘッダー（タイトル・作成済み件数・説明・Current Plan）
 *     → 主要資料 2 枚（親向け説明資料 / Consultation Sheet）
 *     → その他の資料（作成済みの My Note / Study Plan ほか。無ければ出さない）
 *   2 種類しかないのでグループ見出しは置かない。全体を 1 枚の大きなカードで囲わない。
 *
 * My Note / Study Plan を主要資料から外した理由:
 *   どちらも Karte / Worksheet から AI が文章を作るだけの private な資料で、
 *   「自分の考えを整理する」は Worksheet、「条件を見る」は My Plan の Conditions と
 *   役割が重なる。相手に渡せる成果物ではないため、Documents の主役から外した。
 *   ただし**機能は 1 つも消していない**（詳細ページ・URL・生成/編集/保存・API・DB・
 *   保存済みデータはそのまま。作成済みなら「その他の資料」から開ける）。
 *
 * データの扱い（最重要）:
 *   - **ページ表示時に AI 生成を一切行わない**（Anthropic を呼ばない）。
 *     読むのは plan_documents と plan_consultation_sheet の「資料が在るか・いつ更新したか」だけ。
 *     My Note の中身（Karte / Worksheet 由来）は詳細画面が読むので、この一覧では読まない。
 *   - inferred（AI の仮説）は値として出さない。stated / 未定 / 未整理 を区別して出す。
 *   - 未回答を推測で埋めない。架空のユーザーデータ（国名・金額・学校名）を出さない。
 *   - 既存の詳細画面・資料生成機能・共有機能は削除していない。
 *
 * エラー時:
 *   plan_documents が読めないときは、資料の更新日・作成状況に依存する表示を出さず
 *   error 表示のみにする（「資料が無いのか読めていないのか」を取り違えさせないため）。
 */
export default async function PlanDocumentsPage({ params }: PlanDocumentsPageProps) {
  const { planId } = await params;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  // 所有者確認。ここを通らない planId のデータは一切読まない（別 Plan の情報が混ざらない）。
  const { data: plan } = await supabase
    .from("plans")
    .select("id, title")
    .eq("id", planId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!plan) {
    notFound();
  }

  const { data: documents, error: documentsError } = await supabase
    .from("plan_documents")
    .select("id, type, title, updated_at")
    .eq("plan_id", planId)
    .order("updated_at", { ascending: false });

  const rows = (documents ?? []) as PlanDocumentRow[];

  // Consultation Sheet は plan_documents ではなく plan_consultation_sheet が正本（ユーザーが編集するシート）。
  // 読めない場合（migration 未適用など）もカードは出し、更新日だけ出さない。
  const consultationSheet = await loadConsultationSheet(supabase, planId);
  const consultationUpdatedAt =
    consultationSheet.available && consultationSheet.row?.updatedAt ? consultationSheet.row.updatedAt : null;
  const docByType = (type: string) => rows.find((doc) => doc.type === type) ?? null;
  const otherRows = rows.filter(
    (doc) =>
      doc.type !== "my_note" &&
      doc.type !== "study_plan" &&
      doc.type !== "school_comparison" &&
      doc.type !== "parent_explanation",
  );

  const noteDef = DOCUMENT_ROLE_DEFINITIONS.my_note;
  const noteDoc = docByType("my_note");
  const studyPlanDef = DOCUMENT_ROLE_DEFINITIONS.study_plan;
  const studyPlanDoc = docByType("study_plan");
  const parentDef = DOCUMENT_ROLE_DEFINITIONS.parent_explanation;
  const parentDoc = docByType("parent_explanation");

  /**
   * 主要資料は「相手に伝えるための資料」2 種だけ。件数もこの 2 種だけを数える
   * （その他の資料の件数と混ぜない）。**実在チェックの結果そのまま**で、
   * 固定値・推定値は入れない。plan_documents が読めなかった場合は下で null を渡し、
   * 件数の行ごと出さない。
   */
  const primaryCreated = [parentDoc != null, consultationUpdatedAt != null];
  const createdCount = primaryCreated.filter(Boolean).length;

  /**
   * 主要資料。Documents は「留学への思いや計画を、家族や相談相手に伝えるための資料」の
   * 置き場なので、相手に渡す 2 種だけをカードにする。
   * My Note / Study Plan は主要資料から外した（Worksheet / My Plan と役割が重なるため）が、
   * **作成済みのものは下の「その他の資料」から開ける**。詳細ページ・URL・生成/編集/保存・
   * 保存済みデータはすべて残っている。
   */
  const primaryCards: DocumentCardSpec[] = [
    {
      key: "parent_explanation",
      href: `/plans/${planId}/documents/${ROLE_ROUTE_SLUG.parent_explanation}`,
      role: parentDef.role,
      title: parentDef.title,
      lines: ["家族に伝えやすい資料にまとめます。"],
      variant: "parent",
      updatedText: parentDoc ? formatLastUpdated(parentDoc.updated_at) : null,
      cta: parentDoc ? "内容をみる →" : `${parentDef.createLabel} →`,
      shareBadge: true,
      wash: "rgba(232,242,247,0.9)",
    },
    {
      key: "consultation_sheet",
      href: `/plans/${planId}/documents/consultation-sheet`,
      role: "相談する",
      title: "Consultation Sheet",
      lines: ["相談したいことや確認事項を整理します。"],
      variant: "consult",
      updatedText: consultationUpdatedAt ? formatLastUpdated(consultationUpdatedAt) : null,
      cta: consultationUpdatedAt ? "ひらく →" : "相談シートをひらく →",
      wash: "rgba(232,239,234,0.9)",
    },
  ];

  /**
   * その他の資料。主要資料から外した My Note / Study Plan のうち**作成済みのもの**と、
   * 既存の未分類 document を、コンパクトな行で出す。
   * 既存ユーザーが作った資料にアクセスできなくならないようにするための導線なので、
   * 未作成のものは出さない（新規ユーザーには何も見えない）。
   */
  const otherDocuments: OtherDocumentSpec[] = [
    ...(noteDoc
      ? [
          {
            key: "my_note",
            title: noteDoc.title?.trim() || noteDef.title,
            typeLabel: planDocumentTypeLabel("my_note"),
            updatedText: formatLastUpdated(noteDoc.updated_at),
            href: `/plans/${planId}/documents/${ROLE_ROUTE_SLUG.my_note}`,
          },
        ]
      : []),
    ...(studyPlanDoc
      ? [
          {
            key: "study_plan",
            title: studyPlanDoc.title?.trim() || studyPlanDef.title,
            typeLabel: planDocumentTypeLabel("study_plan"),
            updatedText: formatLastUpdated(studyPlanDoc.updated_at),
            href: `/plans/${planId}/documents/${ROLE_ROUTE_SLUG.study_plan}`,
          },
        ]
      : []),
    ...otherRows.map((doc) => ({
      key: doc.id,
      title: doc.title,
      typeLabel: planDocumentTypeLabel(doc.type),
      updatedText: formatLastUpdated(doc.updated_at),
    })),
  ];

  return (
    // My Karte だけ、ページの地を淡いグレーの canvas にして白いカードを浮かせる。
    // アプリ全体の背景（--background）や他画面には影響させない。
    <div className="min-h-dvh bg-[var(--mk-canvas)]">
      {/* lg以上ではAppNavの左sidebarに同じロゴがあるため、ロゴだけのこのbarはmobileのみ。
          戻る導線はヘッダー右端ではなく、他画面と同じ「本文の左上」に置く。 */}
      <header className="border-b border-black/[0.06] bg-[var(--mk-canvas)] px-4 py-3 sm:px-6 lg:hidden">
        <MobileBrandHeader />
      </header>

      <div className="mx-auto max-w-6xl px-4 pt-8 pb-12 sm:px-6 sm:pt-10 sm:pb-14 lg:pt-10 lg:pb-16">
        <PlanBackLink href={`/plans/${planId}`} />

        <DocumentsWorkspaceHeader
          planTitle={plan.title}
          lastUpdatedText={rows.length > 0 ? formatLastUpdated(rows[0].updated_at) : null}
          /* plan_documents が読めないときは件数を出さない（0 件と誤読させない）。 */
          createdCount={documentsError ? null : createdCount}
          totalCount={documentsError ? null : primaryCreated.length}
        />

        {documentsError ? (
          <div className="mk-card mk-pad-lg mt-8">
            <p className="mk-card-title">資料を読み込めませんでした。</p>
            <p className="mk-sub-text mt-2">しばらくしてから再度お試しください。</p>
          </div>
        ) : (
          <div className="mt-8 space-y-12 sm:mt-10 sm:space-y-14">
            <DocumentsSections cards={primaryCards} />
            <OtherDocumentsList items={otherDocuments} />
          </div>
        )}
      </div>
    </div>
  );
}

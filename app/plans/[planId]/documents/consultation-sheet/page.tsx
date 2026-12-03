import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { loadPlanKarte } from "@/lib/planChat";
import { loadPlanWorksheet } from "@/lib/planWorksheet";
import { loadPlanBlueprint } from "@/lib/planBlueprint";
import { formatLastUpdated } from "@/lib/planActivity";
import { loadConsultationSheet } from "@/lib/consultationSheet";
import { buildConsultationCandidates } from "@/lib/consultationCandidates";
import { buildConsultationSummary } from "@/lib/consultationSummary";
import DocumentDetailShell from "@/components/DocumentDetailShell";
import DocumentStateCard from "@/components/DocumentStateCard";
import ConsultationSheetEditor from "@/components/ConsultationSheetEditor";
import ConsultationShareDialog from "@/components/ConsultationShareDialog";
import { loadActiveConsultationShare } from "@/lib/consultationShare";

export const metadata: Metadata = {
  title: "Consultation Sheet",
};

interface ConsultationSheetPageProps {
  params: Promise<{ planId: string }>;
}

/**
 * Consultation Sheet（留学相談シート）の詳細画面。
 *
 * 他の My Karte 資料（AI が生成した本文を読む）と違い、ここはユーザーが直接編集するワークスペース:
 *   相談したいこと / 確認したいこと・To Do / 相談して分かったこと / 次にやること
 * を追加・編集・完了・削除でき、plan_consultation_sheet（1 Plan = 1 行）に自動保存される。
 *
 * このServer Componentが行うこと: ログイン確認・Plan所有者確認 → シート・Karte・Worksheet・My Plan を読む →
 * 上部の前提サマリー（My Plan > Karte stated > 未定）と候補（Karte / Worksheet から deterministic に計算）を作る。
 * 候補は保存しない。ユーザーが「追加する」を押したときだけ通常の項目として保存される（Client 側）。
 * Karte / Worksheet の中身そのものは Client へ渡さない。
 */
export default async function ConsultationSheetPage({ params }: ConsultationSheetPageProps) {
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

  const [sheet, karte, worksheet, blueprint, share] = await Promise.all([
    loadConsultationSheet(supabase, planId),
    loadPlanKarte(supabase, planId),
    loadPlanWorksheet(supabase, planId),
    loadPlanBlueprint(supabase, planId),
    loadActiveConsultationShare(supabase, planId),
  ]);

  const summary = buildConsultationSummary(karte, blueprint.available ? blueprint.data : null);
  const candidates = buildConsultationCandidates(
    karte,
    worksheet.available ? (worksheet.row?.state ?? null) : null,
  );
  const lastUpdated =
    sheet.available && sheet.row?.updatedAt ? formatLastUpdated(sheet.row.updatedAt) : null;

  return (
    <DocumentDetailShell
      planId={planId}
      planTitle={plan.title}
      role="相談する"
      title="Consultation Sheet"
      description="相談したいことや確認事項をまとめて、相談前後のメモとして使えます。"
      lastUpdatedText={lastUpdated}
    >
      {sheet.available ? (
        <>
          {/* 共有導線は編集 UI とは独立（シートの中身は渡さない）。共有中かどうかは Server が毎回渡す。 */}
          <ConsultationShareDialog
            planId={planId}
            initialShare={share.available ? share.share : null}
          />
          <ConsultationSheetEditor
            planId={planId}
            initialRow={sheet.row}
            summary={summary}
            candidates={candidates}
          />
        </>
      ) : (
        <DocumentStateCard
          title="Consultation Sheet を読み込めませんでした。"
          description="しばらくしてから再度お試しください。"
        />
      )}
    </DocumentDetailShell>
  );
}

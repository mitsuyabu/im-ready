import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { loadPlanKarte } from "@/lib/planChat";
import { loadPlanBlueprint } from "@/lib/planBlueprint";
import { loadPlanWorksheet } from "@/lib/planWorksheet";
import { buildMyPlanView } from "@/lib/myPlanView";
import { buildKarteConditionSlots } from "@/lib/karteConditionSlots";
import { buildSchoolComparisonView } from "@/lib/schoolComparisonView";
import { AUSTRALIA_SCHOOLS } from "@/lib/data/schools";
import type { MyKarteSchoolRow } from "@/components/MyKarteSchoolsSection";
import { formatLastUpdated } from "@/lib/planActivity";
import MobileBrandHeader from "@/components/MobileBrandHeader";
import MyPlan from "@/components/MyPlan";

export const metadata: Metadata = {
  title: "My Plan",
};

interface PlanMyPlanPageProps {
  params: Promise<{ planId: string }>;
}

/**
 * My Plan（ユーザーが採用した「実行プラン」）。
 *
 * 表示は 2 ソース:
 *   - plan_blueprint（loadPlanBlueprint）… ユーザー採用値。primary display。
 *   - Karte（loadPlanKarte）             … まだ採用されていない「候補」。区別表示。
 *
 * まだ CRUD は無い（Step 2-3 以降）。blueprint が unavailable（migration 未適用等）でも
 * ページは落とさず、Karte 由来の候補中心で表示する（loadPlanBlueprint.available で判定）。
 * 所有者確認は Plan Home / Worksheet と同じパターン。ここから Karte / blueprint への書き込みはしない。
 *
 * 試験的な再設計で読むデータが 2 つ増えた。どちらも My Karte（/documents）が使っていたのと
 * **同じ pure な変換層**を通すだけで、新しいテーブル・API・AI 呼び出しは足していない:
 *   - plan_worksheet ＋ Karte → buildKarteConditionSlots … Conditions セクション（希望・条件）
 *   - Karte ＋ 学校マスタ     → buildSchoolComparisonView … School Comparison（候補校）
 * どちらも read-only で、このページから Karte / Worksheet / blueprint へは書き込まない。
 */
export default async function PlanMyPlanPage({ params }: PlanMyPlanPageProps) {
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

  const [karte, blueprint, worksheet] = await Promise.all([
    loadPlanKarte(supabase, planId),
    loadPlanBlueprint(supabase, planId),
    loadPlanWorksheet(supabase, planId),
  ]);

  const view = buildMyPlanView(karte, blueprint, AUSTRALIA_SCHOOLS, plan.title);

  // Conditions（希望・条件）。Worksheet が読めない環境では Karte だけで組む（ページは落とさない）。
  const worksheetState = worksheet.available ? (worksheet.row?.state ?? null) : null;
  const conditionSlots = buildKarteConditionSlots(karte, worksheetState);

  // School Comparison（候補にあがっている学校）。My Karte と同じ組み立て方・同じ行の形。
  const schoolCandidates: MyKarteSchoolRow[] = buildSchoolComparisonView(
    karte,
    AUSTRALIA_SCHOOLS,
  ).schools.map((school) => ({
    slug: school.slug,
    name: school.nameJa?.trim() ? school.nameJa : school.name,
    city: school.city,
  }));

  const lastUpdatedIso = blueprint.updatedAt ?? karte.meta.updatedAt ?? null;
  const lastUpdated = lastUpdatedIso ? formatLastUpdated(lastUpdatedIso) : null;

  return (
    <div className="min-h-dvh bg-[var(--mk-canvas)]">
      {/* lg以上ではAppNavの左sidebarに同じロゴがあるため、ロゴだけの単独headerは二重表示を避けて隠す
          （戻る導線は MyPlan 本体の左上に移動している） */}
      <header className="border-b border-[var(--mk-border)] bg-white px-4 py-4 sm:px-6 lg:hidden">
        <MobileBrandHeader />
      </header>

      <MyPlan
        planId={planId}
        planTitle={plan.title}
        view={view}
        lastUpdated={lastUpdated}
        conditionSlots={conditionSlots}
        schoolCandidates={schoolCandidates}
      />
    </div>
  );
}

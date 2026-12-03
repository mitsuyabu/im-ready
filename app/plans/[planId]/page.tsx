import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { loadPlanKarte } from "@/lib/planChat";
import { loadPlanWorksheet } from "@/lib/planWorksheet";
import { formatLastUpdated, loadPlanLastActivityMap } from "@/lib/planActivity";
import { summarizeKarteForCard } from "@/lib/planCardSummary";
import { buildKarteConditionSlots } from "@/lib/karteConditionSlots";
import { getCityGuideDescription } from "@/lib/cityGuide";
import PlanTravelHero from "@/components/PlanTravelHero";
import PlanJourneyRibbon from "@/components/PlanJourneyRibbon";
import PlanHomeFeatureCards from "@/components/PlanHomeFeatureCards";
import ComparisonBoard from "@/components/ComparisonBoard";
import MobileBrandHeader from "@/components/MobileBrandHeader";
import PlanBackLink from "@/components/PlanBackLink";
import DeletePlanButton from "@/components/DeletePlanButton";

export const metadata: Metadata = {
  title: "プラン",
};

type PlanRow = { id: string; title: string; updated_at: string };

interface PlanPageProps {
  params: Promise<{ planId: string }>;
}

function CalendarIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="4" y="5" width="16" height="16" rx="2" />
      <path d="M4 9h16M9 3v4M15 3v4" />
    </svg>
  );
}

/** boarding pass 風の decorative チケット。generic ラベルのみで、具体値は出さない。 */
function BoardingPass() {
  return (
    <svg aria-hidden viewBox="0 0 148 56" className="h-12 w-36 text-[#b4b7b1]" fill="none" stroke="currentColor" strokeWidth="1.2">
      <rect x="1" y="1" width="146" height="54" rx="4" />
      <line x1="102" y1="1" x2="102" y2="55" strokeDasharray="3 3" />
      <text x="9" y="15" fontSize="7" fontWeight="700" fill="currentColor" stroke="none">BOARDING PASS</text>
      <text x="9" y="31" fontSize="6" fill="currentColor" stroke="none">DEPARTURE</text>
      <text x="9" y="45" fontSize="6" fill="currentColor" stroke="none">ARRIVAL</text>
      <path d="M70 20l16-5-5 16-4-7-7-4Z" strokeLinejoin="round" />
      <g strokeWidth="1.4">
        <line x1="110" y1="10" x2="110" y2="46" />
        <line x1="114" y1="10" x2="114" y2="46" />
        <line x1="120" y1="10" x2="120" y2="46" />
        <line x1="126" y1="10" x2="126" y2="46" />
        <line x1="130" y1="10" x2="130" y2="46" />
        <line x1="137" y1="10" x2="137" y2="46" />
        <line x1="142" y1="10" x2="142" y2="46" />
      </g>
    </svg>
  );
}

/**
 * そのPlanのワークスペースの正本URL。planIdをURLから読み、そのつどサーバー側で所有者確認する
 * （グローバルなselectedPlan stateは持たない）。「存在しないPlan」と「他人のPlan」は区別せず
 * どちらもnotFound()（情報漏洩防止）。
 *
 * 見た目は共有デザインのコラージュ構図に寄せる：navy＋破れた紙のヒーロー → 方眼紙の Journey 帯
 * → 主要機能 4 枚（AI相談 / Worksheet / My Plan / Documents。PC は 2×2）→ Comparison Board
 * → 下部フッター（最終更新 ＋ Keep going! ＋ boarding pass）。
 *
 * 今回の試験的な再設計で変えたのは**カードの構成だけ**:
 *   - About This Plan（行き先・出発の目安の 2 行）→ My Plan の機能カードに置き換え。
 *     行き先と出発時期はヒーロー（PlanTravelHero の chips）が出しているので情報は失われない。
 *   - My Karte カード → Documents カード（文言のみ。遷移先 /plans/[planId]/documents は不変）。
 * ヒーロー・Journey 帯・Comparison Board・フッター・取得ロジックはいずれも変更していない。
 *
 * 認証・DB・API・取得ロジック（loadPlanKarte / loadLastChatMessageAt / loadPlanLastActivityMap /
 * summarizeKarteForCard）・PlanWorksheetProgress・導線 URL は変更しない。
 * 実データが無い項目は具体値を創作せず、穏やかな UI fallback 文言のみ。
 * Journey の「いまここ」は「school 候補が提示されていれば index 1（学校を比べる）、それ以外は
 * index 0（気持ちを整理）」という素朴な分岐で、進捗の塗り・チェック・件数は出さない。
 */
export default async function PlanPage({ params }: PlanPageProps) {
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
    .select("id, title, updated_at")
    .eq("id", planId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!plan) {
    notFound();
  }

  const typedPlan = plan as PlanRow;

  // 最終相談日は Plan Home では出さなくなったので読まない（lib/planChat.ts の
  // loadLastChatMessageAt も plan_chat_messages のデータも消していない。
  // 他画面での利用と、この 1 行を戻すだけでの復帰ができる状態を保っている）。
  const [karte, activityMap, worksheet] = await Promise.all([
    loadPlanKarte(supabase, planId),
    loadPlanLastActivityMap(supabase, [planId]),
    // Worksheet の回答済み件数を端末に依存させないため、正本（plan_worksheet）を一緒に読む。
    loadPlanWorksheet(supabase, planId),
  ]);

  const summary = summarizeKarteForCard(karte);
  // Comparison Board の「今の希望・条件からコピー」で使う材料。My Karte と同じ pure な変換層を
  // 通すだけで、新しいクエリ・API・AI 呼び出しは足していない（押したときだけ使われる）。
  const worksheetState = worksheet.available ? (worksheet.row?.state ?? null) : null;
  const conditionSlots = buildKarteConditionSlots(karte, worksheetState);
  const lastActivityIso = activityMap[planId];
  const lastUpdatedIso =
    lastActivityIso && lastActivityIso > typedPlan.updated_at ? lastActivityIso : typedPlan.updated_at;

  const journeyIndex = karte.proposals.presented.some((p) => p.type === "school") ? 1 : 0;

  // Hero 画像切り替え用の「行き先として選択されている都市」。表示用の summary.city（自由記述で
  // 理由が続くことがある）ではなく、Karte の正式な行き先 field を使う。現状 Karte に構造化された
  // destination/city フィールドは schoolPrefs.preferredCity（自由記述・kind:"string"）しか無いため
  // それを採用し、certainty=stated かつ conflict 中でない場合だけ渡す（DB 変更はしない）。
  const preferredCity = karte.schoolPrefs?.preferredCity;
  const preferredCityInConflict = (karte.handoff?.conflicts ?? []).some(
    (c) => c.block === "schoolPrefs" && c.key === "preferredCity",
  );
  const destinationCity =
    !preferredCityInConflict && preferredCity?.certainty === "stated" && preferredCity.value
      ? preferredCity.value
      : null;

  // Hero の説明文: 対応 6 都市なら固定の都市説明（lib/cityGuide.ts）、無ければ Hero 側の既定コピー。
  const cityGuideDescription = getCityGuideDescription(destinationCity);

  return (
    <div className="min-h-dvh bg-white">
      {/* lg以上ではAppNavの左sidebarに同じロゴがあるため、mobileのみこのheader（ロゴ＋タグライン） */}
      <header className="border-b border-[var(--mk-border)] bg-white px-4 py-4 sm:px-6 lg:hidden">
        <MobileBrandHeader />
      </header>

      <div className="mx-auto max-w-7xl px-4 pb-12 pt-5 sm:px-6 sm:pb-16 sm:pt-6">
        <PlanBackLink href="/mypage" label="マイページに戻る" />

        <div>
          <PlanTravelHero
            planId={typedPlan.id}
            title={typedPlan.title}
            city={summary.city}
            destinationCity={destinationCity}
            departureTiming={summary.departureTiming}
            cityGuideDescription={cityGuideDescription}
          />
        </div>

        <div className="mt-4">
          <PlanJourneyRibbon currentIndex={journeyIndex} />
        </div>

        {/* 主要機能 4 枚（AI相談 / Worksheet / My Plan / Documents）。
            骨格・余白・アイコンタイル・タイトル / 説明文 / CTA の位置と、PC で 4 枚の高さを
            揃える仕組みは components/PlanHomeFeatureCards.tsx が 1 か所で持っている
            （このページでレイアウトを決め直さない）。遷移先・機能別カラー・イラストは不変。 */}
        <div className="mt-6">
          <PlanHomeFeatureCards planId={typedPlan.id} karte={karte} worksheet={worksheet} />
        </div>

        {/*
          Comparison Board（留学プランの比較）。My Karte から移動してきた既存モジュールを
          そのまま置いている（コンポーネント・保存キー・データ構造・開閉の挙動は不変）。
          主要機能 4 枚の下・フッターの上に、本文幅いっぱいの独立したモジュールとして置く。
          初期状態は閉じたまま（既存仕様）。閉じている間は見出し 1 ブロックぶんの高さしか
          持たない（PC 124px / mobile 162px）ので、Plan Home を開いた直後に画面を占有しない。
        */}
        <div className="mt-6">
          <ComparisonBoard planId={typedPlan.id} conditionSlots={conditionSlots} />
        </div>

        {/* フッター：実データの最終更新 ＋ 手書き風の一言 ＋ boarding pass 風チケット */}
        <div className="mt-10 flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-t border-[var(--mk-border)] pt-5">
          <span className="mk-sub-text inline-flex items-center gap-1.5">
            <CalendarIcon className="h-3.5 w-3.5" />
            最終更新 {formatLastUpdated(lastUpdatedIso)}
          </span>
          <div className="flex items-center gap-3">
            <span aria-hidden className="font-serif text-sm italic text-[var(--mk-sub)]">Keep going!</span>
            <BoardingPass />
          </div>
          {/* Plan の整理用。確認ダイアログで「消えるもの」を示してから削除する（一覧のカードメニューと同じダイアログ）。 */}
          <div className="w-full">
            <DeletePlanButton planId={typedPlan.id} planTitle={typedPlan.title} userId={user.id} />
          </div>
        </div>
      </div>
    </div>
  );
}

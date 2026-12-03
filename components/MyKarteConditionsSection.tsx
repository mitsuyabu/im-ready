"use client";

import { useState } from "react";
import MyKarteSectionHeader from "@/components/MyKarteSectionHeader";
import {
  CONDITION_SLOT_UNDECIDED_TEXT,
  CONDITION_SLOT_UNKNOWN_TEXT,
  countFilledConditionSlots,
  type ConditionSlot,
  type ConditionSlotId,
  type ConditionSlotSource,
} from "@/lib/karteConditionSlots";

/**
 * My Plan の Conditions セクション（希望・条件の一覧）。
 *
 * 作り直しの狙い:
 *   以前は 10 項目を同じ大きさの小さなカードに押し込んでいたため、1 項目あたりの横幅が
 *   狭く、縦にも長くなっていた。いまは **1 枚の白いパネルの中に、役割でグループ分けした
 *   行を並べる**構成にしている。カードの入れ子を減らし、区切りは薄い線と余白で作る。
 *
 * 情報の強弱（同じ大きさ・色で並べない）:
 *   グループ見出し … 13px / 600 / --mk-label ＋ 字間（小さく、でも読める）
 *   項目ラベル     … 13px / 500 / --mk-sub
 *   項目の値       … 16px / 600 / --mk-ink（いちばん強い）
 *   出所           … 12px / --mk-sub（.mk-meta）。ラベルと同じ行に置いて行数を増やさない
 *   「未定」「未整理」は値と同じ大きさで、太さと色だけ落とす（薄すぎる灰色は使わない）。
 *
 * 横幅の配り方:
 *   短い項目は PC 2 列（十分に広ければ 3 列）、スマートフォンは 2 列。
 *   長い値・食い違いのある項目だけは**横幅いっぱい**に広げて、内容を省略しない。
 *
 * 展開・縮小（§3-4）:
 *   初期表示は「基本条件」（国・都市・出発時期・滞在期間・予算）の 5 項目だけ。
 *   残りは「すべての条件を見る」でその場に展開する（別画面・モーダルへは遷移しない）。
 *   ただし、隠れるグループに **AI相談と Worksheet の食い違い**があるときは、
 *   重要な確認事項が初期表示から完全に消えないよう、折りたたんだままでも件数を知らせる。
 *
 * 値は lib/karteConditionSlots.ts が Karte の stated 値（と Worksheet の回答）から
 * そのまま割り当てたもので、この画面では AI 生成・推測・補完を一切しない。
 * 出所（AI相談から / Worksheetから）は Karte の Field.source にある実データだけを出し、
 * 分からない場合は何も出さない。
 *
 * **read-only**。ここから Karte / plan_blueprint には書き込まない。
 * 編集できるように見せかけるボタンも置かない（変更は AI相談・Worksheet から）。
 */

/** 出所の表示名。Karte の FieldSource にある値だけを訳す（新しい区分を作らない）。 */
const SOURCE_LABEL: Record<NonNullable<ConditionSlotSource>, string> = {
  chat: "AI相談から",
  worksheet: "Worksheetから",
  profile: "アカウント情報から",
};

/**
 * 10 項目のグループ分け。既存の ConditionSlotId をそのまま使い、項目は増やしも減らしもしない。
 * 「どこへ・いつ・いくら」→「何をどう学ぶか」→「どう暮らすか」の順。
 */
type ConditionGroup = {
  id: string;
  title: string;
  ids: ConditionSlotId[];
};

const GROUPS: ConditionGroup[] = [
  { id: "basic", title: "基本条件", ids: ["country", "city", "departure", "duration", "budget"] },
  { id: "study", title: "学習・ビザ", ids: ["visa", "study", "studyDuration"] },
  { id: "life", title: "現地での生活", ids: ["work", "accommodation"] },
];

/** 初期表示するグループ。残りは「すべての条件を見る」で展開する。 */
const ALWAYS_VISIBLE_GROUP_IDS = new Set(["basic"]);

/**
 * 値が長い項目は 1 行に収めず横幅いっぱいにする。
 * 24 文字は「2 列に置いたとき 1〜2 行で収まる」目安で、意味の判定はしていない。
 */
const WIDE_VALUE_CHARS = 24;

function isWide(slot: ConditionSlot): boolean {
  if (slot.state === "conflict") return true;
  return slot.values.join("、").length > WIDE_VALUE_CHARS;
}

/** 項目ごとの小さなアイコン。線画 1 本ぶんの軽さに揃える（塗りを持たせない）。 */
function SlotIcon({ id, className }: { id: ConditionSlotId; className: string }) {
  const common = {
    viewBox: "0 0 24 24",
    fill: "none" as const,
    stroke: "currentColor",
    strokeWidth: 1.5,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    className,
    "aria-hidden": true,
  };
  switch (id) {
    case "country": // globe
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8" />
          <path d="M4 12h16M12 4c2 2.5 2 13 0 16M12 4c-2 2.5-2 13 0 16" />
        </svg>
      );
    case "city": // pin
      return (
        <svg {...common}>
          <path d="M12 21s6-5.2 6-10a6 6 0 1 0-12 0c0 4.8 6 10 6 10Z" />
          <circle cx="12" cy="11" r="2" />
        </svg>
      );
    case "departure": // plane
      return (
        <svg {...common}>
          <path d="M3 13l18-7-7 18-2.5-6.5L3 13Z" />
        </svg>
      );
    case "duration": // clock
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8" />
          <path d="M12 8v4.5l3 2" />
        </svg>
      );
    case "budget": // wallet
      return (
        <svg {...common}>
          <rect x="3.5" y="6.5" width="17" height="12" rx="2.5" />
          <path d="M16 12.5h2" />
        </svg>
      );
    case "visa": // document
      return (
        <svg {...common}>
          <rect x="5" y="3.5" width="14" height="17" rx="2" />
          <path d="M9.5 8.5h5M9.5 12h5M9.5 15.5h3" />
        </svg>
      );
    case "study": // book
      return (
        <svg {...common}>
          <path d="M4 5.5h7v14H4zM13 5.5h7v14h-7z" />
        </svg>
      );
    case "studyDuration": // calendar
      return (
        <svg {...common}>
          <rect x="4" y="5.5" width="16" height="14" rx="2" />
          <path d="M4 10h16M9 3.5v3M15 3.5v3" />
        </svg>
      );
    case "work": // briefcase
      return (
        <svg {...common}>
          <rect x="3.5" y="8" width="17" height="11" rx="2" />
          <path d="M9 8V6h6v2M3.5 12.5h17" />
        </svg>
      );
    case "accommodation": // home
      return (
        <svg {...common}>
          <path d="M4 11l8-6 8 6v8a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-8Z" />
          <path d="M10 20v-5h4v5" />
        </svg>
      );
  }
}

/**
 * 1 項目。ラベル（小さく静かに）→ 値（いちばん強く）→ 出所（いちばん弱く）の 3 段で、
 * 役割ごとに大きさ・太さ・色を変えている。
 */
function SlotRow({ slot }: { slot: ConditionSlot }) {
  const empty = slot.values.length === 0;
  return (
    <div className="min-w-0 py-2.5">
      {/*
        ラベルと出所を同じ行に置く（出所を値の下に 1 行足すと、10 項目ぶんで
        セクションが目に見えて長くなるため）。狭い列では自然に折り返す。
        出所は実データ（Karte の Field.source）がある場合だけで、推測では付けない。
      */}
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
        <p className="flex min-w-0 items-center gap-1.5 text-[13px] font-medium leading-5 text-[var(--mk-sub)]">
          <SlotIcon id={slot.id} className="h-[15px] w-[15px] shrink-0" />
          <span className="truncate">{slot.label}</span>
        </p>
        {slot.source && <span className="mk-meta">{SOURCE_LABEL[slot.source]}</span>}
      </div>

      {empty ? (
        <p className="mt-0.5 text-[16px] font-normal leading-[1.5] text-[var(--mk-sub)]">
          {slot.state === "undecided" ? CONDITION_SLOT_UNDECIDED_TEXT : CONDITION_SLOT_UNKNOWN_TEXT}
        </p>
      ) : (
        /* 複数候補は 1 つに絞らず全部出す。長文でも省略しない。 */
        <p className="mt-0.5 break-words text-[16px] font-semibold leading-[1.5] text-[var(--mk-ink)]">
          {slot.values.join("、")}
        </p>
      )}

      {slot.state === "conflict" && (
        <p className="mk-meta mt-1 inline-flex items-center gap-1.5 rounded-full bg-[var(--mk-block)] px-2 py-0.5 text-[var(--mk-label)]">
          <span aria-hidden className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#d8a24a]" />
          AI相談とWorksheetで内容が違います
        </p>
      )}
    </div>
  );
}

function Group({ group, slots }: { group: ConditionGroup; slots: ConditionSlot[] }) {
  const rows = group.ids
    .map((id) => slots.find((s) => s.id === id))
    .filter((s): s is ConditionSlot => Boolean(s));
  if (rows.length === 0) return null;

  return (
    <div className="py-1 first:pt-0 last:pb-0">
      <p className="pt-4 text-[13px] font-semibold tracking-[0.04em] text-[var(--mk-label)] first:pt-0">
        {group.title}
      </p>
      {/*
        短い項目は 2 列（広い画面では 3 列）、長い項目は横幅いっぱい。
        区切りは薄い線 1 本だけで、セルを枠で囲わない。
      */}
      <div className="mt-1 grid grid-cols-2 gap-x-6 sm:gap-x-8 lg:grid-cols-3 [&>*]:border-t [&>*]:border-[#f0f1ee] [&>*:nth-child(-n+2)]:border-t-0 lg:[&>*:nth-child(-n+3)]:border-t-0">
        {rows.map((slot) => (
          <div
            key={slot.id}
            className={isWide(slot) ? "col-span-2 lg:col-span-3" : ""}
          >
            <SlotRow slot={slot} />
          </div>
        ))}
      </div>
    </div>
  );
}

export default function MyKarteConditionsSection({
  planId,
  slots,
}: {
  planId: string;
  slots: ConditionSlot[];
}) {
  const [expanded, setExpanded] = useState(false);

  const filled = countFilledConditionSlots(slots);
  const visibleGroups = GROUPS.filter((g) => expanded || ALWAYS_VISIBLE_GROUP_IDS.has(g.id));
  const hiddenGroups = GROUPS.filter((g) => !expanded && !ALWAYS_VISIBLE_GROUP_IDS.has(g.id));
  const hiddenCount = hiddenGroups.reduce((n, g) => n + g.ids.length, 0);

  // 折りたたんでいる側に食い違いがあるときは、初期表示からも分かるようにする（§3-4）。
  const hiddenConflicts = hiddenGroups
    .flatMap((g) => g.ids)
    .map((id) => slots.find((s) => s.id === id))
    .filter((s): s is ConditionSlot => Boolean(s) && s!.state === "conflict");

  return (
    <section>
      <MyKarteSectionHeader
        eyebrow="Conditions"
        title="Study Plan"
        description="AI相談とWorksheetで整理した希望・条件（変更はAI相談・Worksheetから）"
        href={`/plans/${planId}/documents/study-plan`}
        meta={filled > 0 ? `${filled} / ${slots.length}` : undefined}
      />

      {filled === 0 ? (
        <div className="mk-card-empty mk-pad-lg">
          <p className="mk-sub-text">
            AI相談やワークシートで条件を整理すると、ここに希望する国や時期、予算などが表示されます。
          </p>
        </div>
      ) : (
        /* カードは 1 枚だけ。この中に全グループを入れ、入れ子のカードは作らない。 */
        <div className="mk-card px-5 py-4 sm:px-6 sm:py-5">
          <div className="divide-y divide-[#eceee9]">
            {visibleGroups.map((group) => (
              <Group key={group.id} group={group} slots={slots} />
            ))}
          </div>

          {hiddenCount > 0 && hiddenConflicts.length > 0 && (
            <p className="mk-sub-text mt-3 flex items-start gap-2 rounded-[10px] bg-[var(--mk-block)] px-3 py-2">
              <span aria-hidden className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-[#d8a24a]" />
              <span>
                下の条件のうち{hiddenConflicts.length}件で、AI相談とWorksheetの内容が違います（
                {hiddenConflicts.map((s) => s.label).join("・")}）。
              </span>
            </p>
          )}

          {(hiddenCount > 0 || expanded) && (
            <div className="mt-3 border-t border-[#eceee9] pt-3">
              <button
                type="button"
                onClick={() => setExpanded((v) => !v)}
                aria-expanded={expanded}
                className="inline-flex items-center gap-1.5 rounded-lg py-1.5 text-[14px] font-medium text-[var(--mk-ink)] transition-colors duration-150 hover:text-[var(--mk-sub)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--mk-ink)]/25"
              >
                {expanded ? "条件を折りたたむ" : `すべての条件を見る（あと${hiddenCount}件）`}
                <svg
                  viewBox="0 0 24 24"
                  className={`h-4 w-4 transition-transform duration-150 ${expanded ? "rotate-180" : ""}`}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden
                >
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

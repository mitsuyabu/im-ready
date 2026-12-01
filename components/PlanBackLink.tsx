import Link from "next/link";

/**
 * Plan 階層の各画面（Worksheet 一覧 / Worksheet 詳細 / AI相談 / My Karte / My Plan / 資料詳細）の
 * 左上に置く「戻る」導線を 1 箇所で持つ共通コンポーネント。
 *
 * これまでは画面ごとに Link を直接書いていたため、文字サイズ（12px / 13px / 14px）・下線の有無・
 * 色（#8a8578 / #6f6a64 / var(--mk-sub) / worksheet-secondary）・置き場所（本文左上 / ヘッダー右端）が
 * ばらばらだった。位置と見た目はここだけで決め、各画面は「どこへ戻るか（href）」と「文言（label）」
 * だけを渡す。今後画面が増えても、このコンポーネントを置けば統一感が保たれる。
 *
 * 遷移先は変えない方針のため href は必須の引数にしている（Plan Home 固定にはしない）。
 * planId をこのコンポーネント内で組み立てることもしない（呼び出し側が現在の planId を渡す）。
 */

/** 既定の文言。Plan Home へ戻る画面はすべてこの文字列を使う。 */
export const PLAN_BACK_LINK_LABEL = "Plan Homeに戻る";

/** 左向き矢印。各画面がテキストの「←」で代用していたものを、同じ太さの線アイコンに統一する。 */
function ArrowLeftIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M19 12H5" />
      <path d="M12 19l-7-7 7-7" />
    </svg>
  );
}

/**
 * 見た目の共通定義。
 *   - 14px / medium / ダークグレー（--mk-sub → hover で --mk-ink）
 *   - 背景色なし・枠線なし・下線なし。主要 CTA に見えないよう蛍光ライムは使わない
 *   - 下の見出しとの余白（mb-5 = 20px）もここで決める。ページ側では足さない
 *   - min-h-[44px] + px-2 でスマートフォンのタップ領域を確保しつつ、
 *     -mx-2 / -my-3 で見た目の位置（＝文字の左端と行の高さ）は従来どおりに保つ。
 *     これにより「メインコンテンツの左端に揃う」と「44px のタップ領域」を両立する。
 */
const BASE_CLASS =
  "-mx-2 -my-3 inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-2 py-3 text-sm font-medium text-[var(--mk-sub)] transition-colors duration-150 hover:text-[var(--mk-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--mk-ink)]/25";

export default function PlanBackLink({
  href,
  label = PLAN_BACK_LINK_LABEL,
  className = "",
}: {
  /** 戻り先。現在の planId から呼び出し側で組み立てる（特定 Plan のハードコードはしない）。 */
  href: string;
  /** 文言。Plan Home 以外へ戻る画面（Worksheet 詳細・資料詳細）だけ上書きする。 */
  label?: string;
  /** ページ側で下の余白などを足したいときだけ使う。 */
  className?: string;
}) {
  // 外側の flex は、負の margin を確実に効かせて「行の高さ＝20px」に見せるためのもの
  // （inline 要素のままだと行ボックスの計算が環境で揺れる）。
  return (
    <div className={`mb-5 flex ${className}`.trim()}>
      <Link href={href} className={BASE_CLASS}>
        <ArrowLeftIcon className="h-4 w-4 shrink-0" />
        {label}
      </Link>
    </div>
  );
}

/**
 * AI相談（/plans/[planId]/chat）専用のアイコンのみの変種。
 *
 * この画面はチャットの表示領域を確保するためにヘッダーを意図的に薄くしており、本文左上に
 * 文字つきの戻る導線を足すとその分だけ会話が狭くなる（§6）。そこで位置はヘッダー内のまま、
 * アイコン・色・ホバー・タップ領域だけを他画面と揃える。文言は aria-label として持つので、
 * 読み上げでは他画面と同じ「Plan Homeに戻る」になる。
 */
export function PlanBackIconLink({
  href,
  label = PLAN_BACK_LINK_LABEL,
  className = "",
}: {
  href: string;
  label?: string;
  className?: string;
}) {
  return (
    <Link
      href={href}
      aria-label={label}
      // h-11 w-11（44px）でタップ領域を確保し、-my-1 で薄いヘッダーの高さを変えない。
      className={`-my-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--mk-sub)] transition-colors duration-150 hover:text-[var(--mk-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--mk-ink)]/25 ${className}`.trim()}
    >
      <ArrowLeftIcon className="h-5 w-5" />
    </Link>
  );
}

import type { ReactNode } from "react";
import PlanBackLink from "@/components/PlanBackLink";
import PlanContextLabel from "@/components/PlanContextLabel";

/**
 * 各資料詳細ページ共通のヘッダー。
 *
 *   ← Documents へ戻る
 *   （mobile のみ）Plan 名
 *   役割（考える / 整理する / 伝える / 相談する）  ← 控えめな eyebrow
 *   タイトル
 *   1 行説明
 *                                         右上: 最終更新
 *
 * 文字は Plan Home / My Plan / Documents 一覧と同じ共通クラスだけで組む
 * （.mk-eyebrow / .mk-page-title / .mk-text / .mk-meta）。このファイルで px を決めない。
 * 以前は資料ごとに 27→34→44px の独自サイズ・独自の色コードを持っていて、
 * 同じ階層の文字がページごとに違って見えていた。
 *
 * 区切りは薄い罫線 1 本（--mk-border）。資料ごとに違う色コードは使わない。
 *
 * hooks を持たない純粋な表示コンポーネント。Server Component（detail page）から描画する。
 * fake status は出さない: 更新日は実データがあるときだけ。
 */
export default function DocumentDetailHeader({
  planId,
  planTitle,
  role,
  title,
  description,
  lastUpdatedText = null,
  action,
}: {
  planId: string;
  planTitle: string;
  /** 「考える」「整理する」「伝える」「相談する」。 */
  role: string;
  title: string;
  /** 1 行説明。 */
  description: string;
  /** formatLastUpdated 済みテキスト。無ければ出さない。 */
  lastUpdatedText?: string | null;
  /** PC で右上に置ける任意要素（現状は未使用）。 */
  action?: ReactNode;
}) {
  return (
    <div className="border-b border-[var(--mk-border)] pb-6">
      <PlanBackLink href={`/plans/${planId}/documents`} label="Documents へ戻る" />

      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
        <div className="min-w-0">
          <PlanContextLabel planTitle={planTitle} />
          <p className="mk-eyebrow">{role}</p>
          <h1 className="mk-page-title mt-1.5 break-words">{title}</h1>
          <p className="mk-text mt-2 text-[var(--mk-sub)]">{description}</p>
        </div>

        <div className="flex shrink-0 items-center gap-3 sm:mt-2">
          {lastUpdatedText && <p className="mk-meta">最終更新 {lastUpdatedText}</p>}
          {action}
        </div>
      </div>
    </div>
  );
}

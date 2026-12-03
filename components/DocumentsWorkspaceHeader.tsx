/**
 * Documents トップの上部（presentation のみ）。
 *
 * 資料室の入口。淡いグレーの canvas の上に置く **白いカード**。
 *   左  … 大きな "Documents" ＋ subcopy ＋ 静かな Plan context（CURRENT PLAN ラベル ＋ plan.title）
 *   右  … 最終更新だけ
 * 文字は共通クラス（.mk-page-title / .mk-sub-text / .mk-eyebrow / .mk-card-title /
 * .mk-meta）だけで組み、このファイルで px を決めない。
 *
 * 作成状況は**タイトルのすぐ下に小さな 1 行**として出す（以前の大きなサマリータイルは廃止）。
 * 数えるのは**主要資料だけ**で、「その他の資料」の件数とは混ぜない。
 * 出すのは実データから数えた「作成済み n件」だけで、達成率・未作成の件数・進捗バーのような
 * 「全部作らせる」表示は作らない。件数が算出できないときは呼び出し側が null を渡し、
 * この行ごと出さない。
 *
 * 画面名が My Karte → Documents に変わっただけで、カードの作り・余白・グラデーションの
 * 色と位置は従来のまま（内部の Karte データモデルや route には一切関係しない）。
 *
 * 手描き装飾・吹き出し・星・波線・マスキングテープ・方眼紙ラベル・decorative copy は置かない。
 * Plan ラベルに出すのは **実際の plan.title だけ**（国旗・国名・留学タイプは作らない）。
 * グラフ・達成率・スコアは置かない。
 *
 * hooks を持たない純粋表示コンポーネント。
 */
export default function DocumentsWorkspaceHeader({
  planTitle,
  lastUpdatedText = null,
  createdCount = null,
  totalCount = null,
}: {
  planTitle: string;
  /** 資料がある場合のみ、formatLastUpdated 済みテキスト。無ければ null。 */
  lastUpdatedText?: string | null;
  /** 作成済みの資料の件数（実データ）。算出できないときは null で、行ごと出さない。 */
  createdCount?: number | null;
  /** 資料の総数。件数の分母としてだけ使う。 */
  totalCount?: number | null;
}) {
  const title = planTitle.trim();
  return (
    <div className="mk-card mk-pad-lg relative overflow-hidden">
      {/*
        左下に差す淡いグラデーション。**右上は置かない**（右上にはサマリータイルが載るため、
        重ねるとタイルの地が濁る）。カード本体は白のまま。
      */}
      <span
        aria-hidden
        className="pointer-events-none absolute -bottom-24 -left-16 hidden h-64 w-64 rounded-full lg:block"
        style={{
          /* Documents の機能別カラー（ラベンダー）。Plan Home の Documents カードと同じ色で、
             「いまどの機能にいるか」を淡いにじみだけで示す（面としては塗らない）。 */
          background:
            "radial-gradient(circle, rgba(233,224,250,0.85) 0%, rgba(255,255,255,0) 70%)",
        }}
      />

      <div className="relative flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between lg:gap-12">
        <div className="min-w-0 lg:max-w-[34rem]">
          <h1 className="mk-page-title">Documents</h1>

          {/* 作成状況。タイトルのすぐ下に、小さく 1 行だけ。 */}
          {createdCount != null && (
            <p className="mk-meta mt-2">
              作成済みの資料 {createdCount}件{totalCount != null ? ` / ${totalCount}件` : ""}
            </p>
          )}

          <p className="mk-text mt-3 text-[var(--mk-sub)]">
            留学への思いや計画を、家族や相談相手に伝えるための資料をまとめます。
          </p>

          {title.length > 0 && (
            <div className="mt-5 inline-flex max-w-full flex-wrap items-center gap-x-3 gap-y-1 rounded-[14px] bg-[var(--mk-block)] px-4 py-2.5">
              <p className="mk-eyebrow">Current Plan</p>
              <p className="mk-card-title min-w-0 break-words">{title}</p>
            </div>
          )}
        </div>

        {lastUpdatedText && (
          <p className="mk-sub-text shrink-0">最終更新: {lastUpdatedText}</p>
        )}
      </div>
    </div>
  );
}

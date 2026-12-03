import Link from "next/link";
import DocumentWorkspaceCard, {
  type DocumentWorkspaceVariant,
} from "@/components/DocumentWorkspaceCard";

/**
 * Documents の資料一覧。
 *
 * 主要資料は「相手に伝えるための資料」2 種（親向け説明資料 / Consultation Sheet）だけにした。
 * 2 種類しかないのでグループ見出し（PERSONAL / SHARE）は置かず、1 つのグリッドに並べる。
 *
 * My Note / Study Plan は主要資料から外したが、**作成済みのものは必ず開ける**ように
 * 「その他の資料」へコンパクトな行として出す（OtherDocumentsList）。
 * 詳細ページ・URL・生成/編集/保存機能・保存済みデータはすべて残っている。
 *
 * 配置は PC 2 列・スマートフォン 1 列。カードは共通の DocumentWorkspaceCard なので、
 * 内部余白・タイトル位置・CTA の位置はそろう（CTA は card 側で mt-auto 固定）。
 * 固定の高さは持たせないので、説明文が長くても見切れない。
 */

export type DocumentCardSpec = {
  key: string;
  href: string;
  /** 小さな役割ラベル（伝える / 相談する）。 */
  role: string;
  title: string;
  lines: string[];
  variant: DocumentWorkspaceVariant;
  /** 実データがあるときだけの最終更新日。無ければ null。 */
  updatedText: string | null;
  cta: string;
  shareBadge?: boolean;
  /** 右上に差す淡いグラデーション。 */
  wash: string;
};

/** 「その他の資料」の 1 行。href があれば開ける（My Note / Study Plan）。 */
export type OtherDocumentSpec = {
  key: string;
  title: string;
  /** 資料の種類ラベル。 */
  typeLabel: string;
  updatedText: string | null;
  /** 詳細ページがあるものだけ。無ければ行はリンクにしない。 */
  href?: string;
};

export function OtherDocumentsList({ items }: { items: OtherDocumentSpec[] }) {
  if (items.length === 0) return null;

  return (
    <section>
      <p className="mk-eyebrow">Archive</p>
      <h2 className="mk-section-title mt-1.5">その他の資料</h2>
      <p className="mk-sub-text mt-1">
        これまでに作成した資料です。内容はそのまま残っていて、いつでも読み返せます。
      </p>

      <div className="mk-card mt-5 divide-y divide-[#f0f1ee]">
        {items.map((item) => {
          const body = (
            <>
              <div className="min-w-0">
                <p className="mk-card-title break-words">{item.title}</p>
                <p className="mk-meta mt-0.5">{item.typeLabel}</p>
              </div>
              <div className="flex shrink-0 items-center gap-3">
                {item.updatedText && <p className="mk-meta">最終更新 {item.updatedText}</p>}
                {item.href && (
                  <span aria-hidden className="mk-meta text-[var(--mk-ink)]">
                    ひらく →
                  </span>
                )}
              </div>
            </>
          );

          return item.href ? (
            <Link
              key={item.key}
              href={item.href}
              className="flex items-center justify-between gap-4 px-5 py-4 transition-colors duration-150 hover:bg-[var(--mk-block)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--mk-ink)]/25 sm:px-6"
            >
              {body}
            </Link>
          ) : (
            <div
              key={item.key}
              className="flex items-center justify-between gap-4 px-5 py-4 sm:px-6"
            >
              {body}
            </div>
          );
        })}
      </div>
    </section>
  );
}

export default function DocumentsSections({ cards }: { cards: DocumentCardSpec[] }) {
  return (
    <section>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5">
        {cards.map((card) => (
          <DocumentWorkspaceCard
            key={card.key}
            href={card.href}
            role={card.role}
            title={card.title}
            lines={card.lines}
            variant={card.variant}
            updatedText={card.updatedText}
            cta={card.cta}
            shareBadge={card.shareBadge}
            surface="#ffffff"
            wash={card.wash}
          />
        ))}
      </div>
    </section>
  );
}

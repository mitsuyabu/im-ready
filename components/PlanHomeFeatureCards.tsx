import Link from "next/link";
import type { Karte } from "@/lib/karte";
import type { LoadedPlanWorksheet } from "@/lib/planWorksheet";
import PlanWorksheetProgress from "@/components/PlanWorksheetProgress";

/**
 * Plan Home の主要機能カード 4 枚（AI相談 / Worksheet / My Plan / Documents）。
 *
 * 4 枚を**同じ骨格**で描く:
 *   [アイコンタイル] [タイトル → 説明文（→ Worksheet だけ補助情報）] [CTA]
 *   狭い画面では CTA だけが次の行に折り返す（アイコンはテキストの横に残す）。
 *   アイコンを上に積むと mobile で縦に伸びるため、折り返し方式にしている。
 *
 * 位置の揃え方:
 *   - 行は `items-start` なので、アイコンタイル・タイトル・説明文の開始位置が 4 枚で一致する。
 *   - CTA だけ `self-center`。4 枚の高さが等しいので、結果として CTA の y 位置も一致する。
 *     （CTA を独立した下段に置くと、そのぶんカードが 1 行ぶん高くなるので採らなかった）
 *
 * 高さの揃え方（§2-1）:
 *   - PC（lg 以上）は grid に `auto-rows-fr` を置き、カードに `h-full` を持たせる。
 *     これで**上段・下段を含む 4 枚すべて**が同じ高さになる。固定 px は使っていないので、
 *     文章量が変わっても自動で揃う。
 *   - mobile は 1 カラムなので `auto-rows-fr` を効かせない。無理に高さを揃えると
 *     短いカードに空白が溜まり、長いカードが見切れるため。骨格が同じなので
 *     高さが違っても 4 枚の見た目は揃う。
 *
 * 余白・アイコンタイルの大きさ・タイトル位置・説明文の開始位置・CTA の位置は
 * このファイルの 1 か所（FeatureCard）で決めており、カードごとに変えていない。
 *
 * 遷移先・機能別カラー・イラスト・蛍光ライムの主要 CTA は従来のまま。
 */

/** カード共通の chrome。地は白のままで、枠・影・角丸だけでカードを立たせる。 */
const CARD =
  "mk-card relative flex h-full flex-wrap items-start gap-x-4 gap-y-3 overflow-hidden p-5 sm:flex-nowrap sm:gap-x-5 sm:p-6";

/**
 * 4 点きらめき。カードのイラスト内の小さなアクセントとしてだけ使う。
 */
const SPARKLE_D =
  "M0-10C1.3-4.2 4.2-1.3 10 0 4.2 1.3 1.3 4.2 0 10-1.3 4.2-4.2 1.3-10 0-4.2-1.3-1.3-4.2 0-10Z";

/**
 * 機能別カラー（globals.css の --fn-*）。使うのは**アイコンの背景**だけで、
 * カード自体の地色にはしない。4 枚ともまったく同じ寸法。
 */
const ICON_TILE =
  "fn-icon h-[64px] w-[64px] rounded-[18px] sm:h-[72px] sm:w-[72px]";

/** アイコンタイルの中に置くイラストのサイズ。 */
const CARD_ICON_CLASS = "h-11 w-11 shrink-0 sm:h-[52px] sm:w-[52px]";

/* ------------------------------------------------------------------ */
/* イラスト（従来のものをそのまま使う）                                  */
/* ------------------------------------------------------------------ */

/**
 * AI相談カードのイラスト（Mindtrip 参考のエディトリアル表現）。
 * navy outline + pastel fill のシンプルなオブジェクト（吹き出し 2 つ＝対話）。
 * 背景は塗らない（透過）ので、機能別カラーのアイコン背景がそのまま下地になる。
 */
function AiConsultIllustration({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 96 96" className={className} fill="none" aria-hidden>
      <g transform="rotate(-2 48 48)" stroke="#2b3a55" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        {/* 奥の吹き出し（相手の声）: セージ地 */}
        <path
          d="M 59 36 h 18 a 11 11 0 0 1 11 11 v 12 a 11 11 0 0 1 -11 11 h -4 l 1.5 8 -10 -8 h -5.5 a 11 11 0 0 1 -11 -11 v -12 a 11 11 0 0 1 11 -11 z"
          fill="#dde8e1"
        />
        <path d="M 67 50 h 13" opacity="0.55" />
        <path d="M 67 58 h 8" opacity="0.55" />

        {/* 手前の吹き出し（自分の声）: 白地。尾は左下へ少し長めに流す */}
        <path
          d="M 20 16 h 30 a 12 12 0 0 1 12 12 v 14 a 12 12 0 0 1 -12 12 h -18 l -11 9 1.5 -9 h -2.5 a 12 12 0 0 1 -12 -12 v -14 a 12 12 0 0 1 12 -12 z"
          fill="#ffffff"
        />
        <path d="M 20 30 h 28" opacity="0.7" />
        <path d="M 20 39 h 19" opacity="0.7" />
      </g>

      {/* きらめき（カード装飾と同じ 4 点の形で揃える） */}
      <path d={SPARKLE_D} transform="translate(80 18) scale(0.62)" fill="#e0806a" opacity="0.85" />
      <path d={SPARKLE_D} transform="translate(90 32) scale(0.3)" fill="#e0806a" opacity="0.5" />
    </svg>
  );
}

/**
 * Worksheet カードのイラスト。AiConsultIllustration と同じ描き方で揃えている。
 * モチーフは「チェックを入れていく記入シートと鉛筆」。
 */
function WorksheetIllustration({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 96 96" className={className} fill="none" aria-hidden>
      <g transform="rotate(-3 48 48)" stroke="#2b3a55" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        {/* 記入シート */}
        <path d="M 24 12 h 42 a 6 6 0 0 1 6 6 v 58 a 6 6 0 0 1 -6 6 h -42 a 6 6 0 0 1 -6 -6 v -58 a 6 6 0 0 1 6 -6 z" fill="#ffffff" />
        {/* チェック欄（上 2 つは記入済み＝セージ、3 つめはこれから） */}
        <rect x="26" y="26" width="11" height="11" rx="3.5" fill="#dde8e1" />
        <rect x="26" y="44" width="11" height="11" rx="3.5" fill="#dde8e1" />
        <rect x="26" y="62" width="11" height="11" rx="3.5" fill="#ffffff" />
        <path d="M 29 31.6 l 2.2 2.3 4.1 -4.7" />
        <path d="M 29 49.6 l 2.2 2.3 4.1 -4.7" />
        {/* 回答の行 */}
        <path d="M 43 31 h 22" opacity="0.6" />
        <path d="M 43 49 h 17" opacity="0.6" />
        <path d="M 43 67 h 22" opacity="0.6" />
      </g>

      {/* 鉛筆（シートの右下に重ねてコラージュらしく） */}
      <g transform="rotate(-3 48 48)" stroke="#2b3a55" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M 66 84 l 16 -16 7 7 -16 16 -9 2 z" fill="#fbe3c9" />
        <path d="M 66 84 l 4 -9 5 5 z" fill="#2b3a55" />
      </g>

      <path d={SPARKLE_D} transform="translate(82 20) scale(0.62)" fill="#7f9a6a" opacity="0.8" />
      <path d={SPARKLE_D} transform="translate(90 33) scale(0.3)" fill="#7f9a6a" opacity="0.45" />
    </svg>
  );
}

/**
 * Documents カードのイラスト。「浮いている小カード」を資料の重なりに読み替えたもの。
 * 奥からクリーム → 白 → 白の 3 枚を少しずつ角度を変えて重ね、紙が束ねてある感じを出す。
 */
function DocumentsIllustration({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 96 96" className={className} fill="none" aria-hidden>
      <g stroke="#2b3a55" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        {/* 奥の 1 枚（クリーム） */}
        <g transform="rotate(-11 48 52)">
          <rect x="18" y="26" width="48" height="52" rx="7" fill="#fdf0cf" />
        </g>
        {/* 中の 1 枚 */}
        <g transform="rotate(-4 48 52)">
          <rect x="24" y="22" width="48" height="54" rx="7" fill="#ffffff" />
        </g>
        {/* 手前の 1 枚（見出しの帯と本文の行） */}
        <g transform="rotate(4 48 52)">
          <rect x="30" y="20" width="48" height="56" rx="7" fill="#ffffff" />
          <rect x="37" y="29" width="20" height="7" rx="3.5" fill="#dde8e1" />
          <path d="M 37 46 h 34" opacity="0.6" />
          <path d="M 37 55 h 27" opacity="0.6" />
          <path d="M 37 64 h 31" opacity="0.6" />
        </g>
      </g>

      <path d={SPARKLE_D} transform="translate(16 20) scale(0.6)" fill="#cf9f4c" opacity="0.8" />
      <path d={SPARKLE_D} transform="translate(8 33) scale(0.29)" fill="#cf9f4c" opacity="0.45" />
    </svg>
  );
}

/**
 * My Plan カードのアイコン。
 * TODO: My Plan 専用のイラストはまだ無いため、暫定で既存の線アイコンを使っている。
 * 新規イラストの制作は別途検討する（アイコンタイルの寸法と配置は他 3 枚と同じ）。
 */
function CalendarIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <rect x="4" y="5" width="16" height="16" rx="2" />
      <path d="M4 9h16M9 3v4M15 3v4" />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* カード本体（4 枚で共通。ここ以外でレイアウトを決めない）               */
/* ------------------------------------------------------------------ */

function FeatureCard({
  title,
  description,
  tone,
  icon,
  href,
  cta,
  primary = false,
  meta,
}: {
  title: string;
  description: string;
  /** アイコン背景に使う機能別カラーの CSS 変数名。 */
  tone: string;
  icon: React.ReactNode;
  href: string;
  cta: string;
  /** 蛍光ライムの主要 CTA にするか（このページでは AI相談だけ）。 */
  primary?: boolean;
  /** 説明文の下に置く補助情報（Worksheet の進捗だけ）。無ければ何も置かない。 */
  meta?: React.ReactNode;
}) {
  return (
    <section className={CARD}>
      <span aria-hidden className={ICON_TILE} style={{ backgroundColor: `var(${tone})` }}>
        {icon}
      </span>
      {/* basis を持たせることで、狭い画面では CTA だけが次の行へ折り返す
          （アイコンは常にテキストの横に残るので、縦に伸びない）。 */}
      <div className="min-w-0 flex-1 basis-[11rem]">
        <h2 className="mk-card-title">{title}</h2>
        <p className="mk-text mt-1.5 text-[var(--mk-sub)]">{description}</p>
        {meta && <div className="mt-2.5">{meta}</div>}
      </div>
      <Link
        href={href}
        className={`${primary ? "btn-primary" : "btn-quiet"} shrink-0 self-start sm:self-center`}
      >
        {cta}
      </Link>
    </section>
  );
}

export default function PlanHomeFeatureCards({
  planId,
  karte,
  worksheet,
}: {
  planId: string;
  karte: Karte;
  worksheet?: LoadedPlanWorksheet;
}) {
  return (
    <div
      id="plan-home-cards"
      className="grid grid-cols-1 gap-4 lg:auto-rows-fr lg:grid-cols-2 lg:gap-x-6 lg:gap-y-4"
    >
      <FeatureCard
        title="AI相談"
        description="AIカウンセラーと話しながら、留学への希望や疑問を整理します。"
        tone="--fn-chat"
        icon={<AiConsultIllustration className={CARD_ICON_CLASS} />}
        href={`/plans/${planId}/chat`}
        cta="相談を続ける →"
        primary
      />

      <FeatureCard
        title="Worksheet"
        description="設問に答えながら、留学の目的や希望条件を整理します。"
        tone="--fn-worksheet"
        icon={<WorksheetIllustration className={CARD_ICON_CLASS} />}
        href={`/plans/${planId}/worksheet`}
        cta="見直す →"
        meta={<PlanWorksheetProgress planId={planId} karte={karte} serverWorksheet={worksheet} />}
      />

      <FeatureCard
        title="My Plan"
        description="整理した情報をもとに、自分の留学計画を具体化します。"
        tone="--fn-plan"
        icon={<CalendarIcon className="h-8 w-8 shrink-0 sm:h-9 sm:w-9" />}
        href={`/plans/${planId}/my-plan`}
        cta="計画を見る →"
      />

      <FeatureCard
        title="Documents"
        description="留学準備の資料をまとめ、確認・編集・共有できます。"
        tone="--fn-karte"
        icon={<DocumentsIllustration className={CARD_ICON_CLASS} />}
        href={`/plans/${planId}/documents`}
        cta="資料を見る →"
      />
    </div>
  );
}

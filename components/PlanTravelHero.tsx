import Image from "next/image";
import { getPlanHeroImage, planHeroV2Art, toCityChipText, toDepartureHeroText } from "@/lib/planHeroImage";
import EditablePlanTitle from "@/components/EditablePlanTitle";

/**
 * Plan 選択後トップのヒーロー（presentation のみ）。
 *
 * 行き先として選択されている都市（destinationCity）が対応 6 都市
 *（Gold Coast / Sydney / Melbourne / Brisbane / Cairns / Perth）のいずれかなら、その都市画像を
 * 背景に使う（CityImageHero：next/image で全面表示・左に warm overlay・装飾は最小限）。
 * 対応が無い / 未設定なら CollageHero（既存の navy ＋ 手ちぎり紙のコラージュ Hero。削除しない）。
 *
 * 画像の切り替えは lib/planHeroImage.ts の getPlanHeroImage(destinationCity) に集約
 *（都市ごとの分岐関数は増やさない）。表示用の自由記述 city は判定に使わない。
 *
 * 表示する実データは plan.title と stated の city / departureTiming だけ。fake data は追加しない
 *（画像が都市別になっても Australia / Working Holiday / beach lifestyle 等は一切創作しない）。
 * 装飾はすべて aria-hidden・pointer-events-none。hooks を持たない純粋表示コンポーネント。
 */

const PAPER_TORN =
  "polygon(0 8px, 6% 2px, 13% 11px, 21% 3px, 29% 12px, 37% 4px, 46% 11px, 55% 2px, 64% 13px, 73% 4px, 82% 10px, 91% 2px, 100% 9px, calc(100% - 6px) 22%, 100% 40%, calc(100% - 7px) 58%, 100% 76%, calc(100% - 5px) 92%, 100% 100%, 88% calc(100% - 6px), 72% 100%, 58% calc(100% - 7px), 42% 100%, 28% calc(100% - 6px), 12% 100%, 0 calc(100% - 5px), 6px 80%, 0 62%, 7px 44%, 0 26%, 5px 12%)";

const SALMON_TORN =
  "polygon(0 0, 100% 0, 100% 46%, 92% 74%, 84% 100%, 74% 62%, 66% 92%, 55% 55%, 46% 96%, 37% 58%, 28% 100%, 19% 66%, 10% 100%, 0 70%)";

const WAVE_TORN =
  "polygon(0 44%, 9% 20%, 18% 48%, 28% 14%, 38% 46%, 48% 12%, 58% 44%, 68% 16%, 78% 46%, 88% 18%, 100% 40%, 100% 100%, 0 100%)";

/** 薄い紙ノイズ（feTurbulence を data-URI 化）。overlay で低 opacity 合成する。 */
const GRAIN =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='140' height='140'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")";

/** 参考デザインの chip に寄せた共通 pill（location / departure / fallback すべて同じルール）。
 * Hero の紙面になじむ薄い生成り地・背景より少し濃い warm greige の細枠・navy 寄りの文字と icon・
 * ごく軽い紙の浮き。白／半透明白は使わない。 */
const CHIP_CLASS =
  "inline-flex items-center gap-2 rounded-full border border-[#b8ad9d] bg-[#f7f2e8] px-4 py-2.5 text-sm font-medium leading-none text-[#24324a] shadow-[0_1px_2px_rgba(66,55,42,0.08)] sm:text-base";

/**
 * v2 画像（額縁の無いリアル寄りの風景）の上に置く chip。
 * 白を基調とした現在のサービスデザインに合わせ、生成りではなく白地 ＋ 共通の border 色にする。
 */
const CHIP_CLASS_V2 =
  "inline-flex items-center gap-2 rounded-full border border-[var(--mk-border)] bg-white/90 px-3 py-2.5 text-sm font-medium leading-none text-[var(--mk-ink)] shadow-[0_1px_2px_rgba(20,30,45,0.06)] backdrop-blur-[2px] sm:px-4 sm:text-base";

// chip 表示用の短文化（都市名だけ／出発まであと◯ヶ月）は lib/planHeroImage.ts の
// toCityChipText / toDepartureHeroText を共通利用する（「このPlanについて」カードも同じ helper）。

const SUBTITLE = "このPlanの条件や考えを整理していこう。";
const FALLBACK_CHIP = "行き先・時期はこれから整理";

/** タイトル用の responsive font-size（ellipsis せず 14 文字を 1 行に収める・§5 / §6）。 */
const TITLE_SIZE = "text-[clamp(1.25rem,3.6vw,3rem)]";

type HeroProps = {
  /** タイトルその場編集（plans.title の owner-scoped update）に使う。 */
  planId: string;
  title: string;
  /** 対応 6 都市のときだけ固定の都市説明（lib/cityGuide.ts）。無ければ null → SUBTITLE。 */
  cityGuideDescription?: string | null;
  /** 表示用の都市テキスト（stated の schoolPrefs.preferredCity。自由記述・説明文込みのことがある）。 */
  city: string | null;
  /**
   * Hero 画像の切り替え判定にだけ使う「行き先として選択されている都市」。
   * page.tsx が Karte の正式な行き先 field（schoolPrefs.preferredCity、certainty=stated かつ
   * conflict 中でない）から渡す。無ければ null。表示には使わない。
   */
  destinationCity?: string | null;
  departureTiming: string | null;
};

function PinIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M12 21s7-6.5 7-12a7 7 0 1 0-14 0c0 5.5 7 12 7 12Z" />
      <circle cx="12" cy="9" r="2.5" />
    </svg>
  );
}

function CalendarIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="4" y="5" width="16" height="16" rx="2" />
      <path d="M4 9h16M8 3v4M16 3v4" />
    </svg>
  );
}

/**
 * タイトル下の説明エリア。対応都市があれば都市の魅力（固定文）、無ければ SUBTITLE（§10 / §12 / §17）。
 */
function HeroCopy({
  cityGuideDescription,
  v2 = false,
}: Pick<HeroProps, "cityGuideDescription"> & { v2?: boolean }) {
  return (
    <div className="mt-3 max-w-md sm:max-w-lg">
      <p
        className={
          v2
            ? "text-[15px] leading-[1.7] text-[var(--mk-body)] sm:text-[16px]"
            : "text-[15px] leading-[1.7] text-[#3f3a33] sm:text-[16px]"
        }
      >
        {cityGuideDescription || SUBTITLE}
      </p>
    </div>
  );
}

function Chips({
  city,
  departureTiming,
  v2 = false,
}: Pick<HeroProps, "city" | "departureTiming"> & { v2?: boolean }) {
  const hasChips = Boolean(city || departureTiming);
  const chip = v2 ? CHIP_CLASS_V2 : CHIP_CLASS;
  return (
    // 横並びではなく縦積み。上に location、下に departure。
    // v2 だけ、狭い画面では横に並べて縦の占有を減らす（都市側に高さを譲る）。
    <div
      className={
        v2
          ? "mt-4 flex flex-wrap items-start gap-2 sm:mt-5 sm:flex-col sm:gap-3"
          : "mt-5 flex flex-col items-start gap-3"
      }
    >
      {!hasChips && <span className={chip}>{FALLBACK_CHIP}</span>}
      {city && (
        <span className={chip}>
          <PinIcon className="h-4 w-4 shrink-0" />
          {toCityChipText(city)}
        </span>
      )}
      {departureTiming && (
        <span className={chip}>
          <CalendarIcon className="h-4 w-4 shrink-0" />
          {toDepartureHeroText(departureTiming)}
        </span>
      )}
    </div>
  );
}

export default function PlanTravelHero(props: HeroProps) {
  // Hero 画像は「行き先として選ばれている都市」(destinationCity) だけで決める。
  // 表示用の自由記述 city は判定に使わない。対応都市が無ければ既存 CollageHero。
  const heroImage = getPlanHeroImage(props.destinationCity);
  return heroImage ? (
    <CityImageHero {...props} src={heroImage} />
  ) : (
    <CollageHero {...props} />
  );
}

/* ------------------------------------------------------------------ */
/* 対応都市: 都市画像 Hero（6 都市共通の presentation）                 */
/* ------------------------------------------------------------------ */

function CityImageHero({
  planId,
  title,
  city,
  departureTiming,
  cityGuideDescription,
  src,
}: HeroProps & { src: string }) {
  // v2（額縁の無いリアル寄りの風景）は、旧画像とは見せ方のルールが違う。
  // モバイル用画像も object-position も lib/planHeroImage.ts が持っていて、
  // ここでは都市名を見ない（都市ごとのコンポーネントは作らない）。
  const art = planHeroV2Art(src);

  if (art) {
    return (
      // 地色は白（旧画像のような額縁・生成りの地は作らない）。角丸は他カードと同じ。
      <div className="relative overflow-hidden rounded-[24px] bg-white">
        {/*
          mobile（< sm）だけ、画像とテキストを**縦に積む**。
          横長のまま文字を重ねると、一番見せたい高層ビル群が文字の下に隠れてしまうため
          （画面幅が狭いと object-position の調整だけでは両立できない）。
          画像はモバイル専用のトリミング（右側＝都市・海岸線だけを切り出したもの）を使い、
          拡大はせず object-cover のみ。
        */}
        <div className="relative h-[190px] w-full sm:hidden">
          <Image
            src={art.mobileSrc}
            alt=""
            fill
            priority
            /*
             * mobile 用と sm 以上用の 2 枚を CSS で出し分けているため、表示されない側も
             * priority のぶん取得されてしまう。sizes で「sm 以上では 1px しか要らない」と
             * 伝えることで、取得されるのは srcset の最小候補（数 KB）だけになる。
             * display される帯域（< sm）の指定は 100vw のままなので画質は変わらない。
             */
            sizes="(min-width: 640px) 1px, 100vw"
            className={`object-cover ${art.mobileObjectClass}`}
          />
        </div>

        {/* sm 以上は従来どおりの 1 枚もの（左に文字・右に景色）。
            mobile 用と 2 枚を CSS で出し分けており、表示されない側も priority のぶん取得される。
            Hero は LCP になるので表示の確実さを優先した（取得されるのは Next が最適化した
            小さい派生ファイルで、元の webp がそのまま 2 枚落ちてくるわけではない）。 */}
        <div className="relative sm:min-h-[280px]">
          {/*
            背景：行き先都市の画像。object-position は空と砂浜の余白を落として
            ビル群が入る位置にする（sm はやや右寄り、lg は中央）。
          */}
          <Image
            src={src}
            alt=""
            fill
            priority
            /* 同上。mobile では表示されないので 1px 扱いにして取得量を抑える。 */
            sizes="(min-width: 1024px) 1024px, (min-width: 640px) 100vw, 1px"
            className={`hidden object-cover sm:block ${art.objectClass}`}
          />

          {/* 文字の下（左側）だけを白く起こす。画像の色と夕景の空気感を残したいので全面には敷かない。
              mobile は画像に重ならないので、この overlay 自体を出さない。 */}
          <span
            aria-hidden
            className="pointer-events-none absolute inset-0 hidden bg-gradient-to-r from-white/85 via-white/35 to-transparent sm:block"
          />

          {/* 本文。mobile は画像の下の白地、sm 以上は左の余白の上で縦中央。 */}
          <div className="relative z-10 flex flex-col px-5 pb-6 pt-5 sm:min-h-[280px] sm:max-w-[58%] sm:justify-center sm:py-12 sm:pl-[8%] sm:pr-4">
            <EditablePlanTitle
              planId={planId}
              initialTitle={title}
              headingClassName={`${TITLE_SIZE} font-bold leading-[1.15] tracking-tight text-[var(--mk-ink)]`}
            />
            <HeroCopy cityGuideDescription={cityGuideDescription} v2 />
            <Chips city={city} departureTiming={departureTiming} v2 />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative overflow-hidden rounded-[24px] bg-[#eef2f4]">
      <div className="relative min-h-[248px] sm:min-h-[280px]">
        {/* 背景：行き先都市の画像（左に明るい余白・右に景色）。このページの主要画像。
            object-position は当面 6 都市共通（Desktop は center、狭い画面だけ少し右寄せ）。 */}
        <Image
          src={src}
          alt=""
          fill
          priority
          sizes="(min-width: 1024px) 1024px, 100vw"
          className="object-cover object-[58%_center] sm:object-[54%_center] lg:object-center"
        />

        {/* 左側だけの warm overlay（文字の可読性用。画像が元々明るいので強くしすぎない）。 */}
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#fffaf0]/95 via-[#fffaf0]/58 to-transparent sm:from-[#fffaf0]/88 sm:via-[#fffaf0]/42"
        />

        {/* ごく薄い紙ノイズ */}
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[0.05] mix-blend-overlay"
          style={{ backgroundImage: GRAIN }}
        />

        {/* 本文（左・明るい余白の上）。eyebrow は無し（title から始める）。 */}
        <div className="relative z-10 flex min-h-[248px] max-w-[88%] flex-col justify-center px-5 py-11 sm:min-h-[280px] sm:max-w-[62%] sm:py-12 sm:pl-[8%]">
          <EditablePlanTitle
            planId={planId}
            initialTitle={title}
            headingClassName={`${TITLE_SIZE} font-bold leading-[1.15] tracking-tight text-[#182233] drop-shadow-[0_1px_2px_rgba(255,250,240,0.7)]`}
          />
          <HeroCopy cityGuideDescription={cityGuideDescription} />
          <Chips city={city} departureTiming={departureTiming} />
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* それ以外: 既存コラージュ Hero（fallback・削除しない）               */
/* ------------------------------------------------------------------ */

function CollageHero({
  planId,
  title,
  city,
  departureTiming,
  cityGuideDescription,
}: HeroProps) {
  return (
    <div className="relative overflow-hidden rounded-[24px] bg-[#223650]">
      {/* ちぎれ縁を荒らす SVG フィルタ定義 */}
      <svg aria-hidden width="0" height="0" className="absolute">
        <defs>
          <filter id="pth-torn" x="-20%" y="-20%" width="140%" height="140%">
            <feTurbulence type="fractalNoise" baseFrequency="0.018 0.05" numOctaves="3" seed="7" result="n" />
            <feDisplacementMap in="SourceGraphic" in2="n" scale="7" xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </defs>
      </svg>

      <div className="relative min-h-[248px] sm:min-h-[280px]">
        {/* 夕日・短い放射線・波線・ヤシ（右側） */}
        <svg
          aria-hidden
          viewBox="0 0 240 240"
          preserveAspectRatio="xMidYMid slice"
          className="pointer-events-none absolute right-0 top-0 h-full w-[46%] opacity-60 sm:w-[36%] sm:opacity-95"
        >
          <circle cx="112" cy="128" r="30" fill="#e8a486" opacity="0.5" />
          <g stroke="#e8a486" strokeWidth="2.6" strokeLinecap="round" opacity="0.75">
            <path d="M112 84v-11M132 92l7-8M92 92l-7-8M148 108l10-6M76 108l-10-6" />
          </g>
          <g stroke="#7d94b5" strokeWidth="2.6" fill="none" strokeLinecap="round" opacity="0.8">
            <path d="M-6 184c26-12 48 10 74 2s50-10 76 0 44 8 70-2" />
            <path d="M-6 202c26-10 48 8 74 0s50-8 76 2 44 6 70-2" />
            <path d="M-6 220c26-8 48 8 74 2s50-8 76 0 44 6 70-2" />
          </g>
          <g stroke="#8a9a86" strokeWidth="2.4" fill="none" strokeLinecap="round">
            <path d="M182 210c-2-22-3-40-2-56" />
            <path d="M180 154c-14-8-24-6-32 2M180 154c14-9 26-8 34 1M180 154c-7-15-6-27 2-37M180 154c9-13 21-16 33-12" opacity="0.9" />
          </g>
        </svg>

        {/* 右上の消印スタンプ */}
        <svg
          aria-hidden
          viewBox="0 0 96 68"
          className="pointer-events-none absolute right-2 top-2 hidden h-[70px] w-28 -rotate-3 text-[#a9b6c8] sm:block"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
        >
          <rect x="4" y="4" width="88" height="60" rx="3" strokeDasharray="4 3" />
          <path d="M12 24c8-6 16 6 24 0s16-6 24 0 16 6 24 0" />
          <path d="M12 34c8-6 16 6 24 0s16-6 24 0 16 6 24 0" />
          <path d="M12 44c8-6 16 6 24 0s16-6 24 0 16 6 24 0" />
          <path d="M34 12l24-4-6 22-4-9-14-9Z" strokeLinejoin="round" opacity="0.9" />
        </svg>

        {/* 左の手描き星 */}
        <svg
          aria-hidden
          viewBox="0 0 24 24"
          className="pointer-events-none absolute left-3 top-6 h-7 w-7 -rotate-6 text-[#cdd6e2] sm:left-4 sm:top-8"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinejoin="round"
        >
          <path d="M12 3l2.4 5.6 6 .6-4.5 4 1.3 5.9L12 21l-5.2 3.1 1.3-5.9-4.5-4 6-.6L12 3z" />
        </svg>

        {/* 読みやすさ用の横グラデーション */}
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#223650] via-[#223650]/8 to-transparent"
        />

        {/* 下部右寄りの水色ちぎり紙／波 */}
        <span
          aria-hidden
          className="pointer-events-none absolute bottom-1 left-[8%] h-12 w-[70%] bg-[#7d94b5]/45 sm:left-auto sm:right-[8%] sm:w-[52%]"
          style={{ clipPath: WAVE_TORN, filter: "url(#pth-torn)" }}
        />
        <span
          aria-hidden
          className="pointer-events-none absolute bottom-1 left-[22%] h-9 w-[52%] bg-[#dce9f5]/55 sm:left-auto sm:right-[12%] sm:w-[40%]"
          style={{ clipPath: WAVE_TORN, filter: "url(#pth-torn)" }}
        />

        {/* 大きく手でちぎった生成り紙 */}
        <span
          aria-hidden
          className="pointer-events-none absolute inset-y-3 left-[3%] right-[6%] -rotate-[0.6deg] bg-gradient-to-br from-[#fefdf6] to-[#f6efdf] sm:left-[5%] sm:right-[30%]"
          style={{
            clipPath: PAPER_TORN,
            filter: "url(#pth-torn) drop-shadow(0 8px 16px rgba(0,0,0,0.34))",
          }}
        />

        {/* 上辺のサーモンちぎり紙 */}
        <span
          aria-hidden
          className="pointer-events-none absolute left-[8%] top-0 h-7 w-[46%] rotate-1 bg-[#e9987b]/70 sm:w-[30%]"
          style={{ clipPath: SALMON_TORN, filter: "url(#pth-torn)" }}
        />

        {/* 全体の薄い紙ノイズ */}
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[0.06] mix-blend-overlay"
          style={{ backgroundImage: GRAIN }}
        />

        {/* 右下の方眼テープ */}
        <span
          aria-hidden
          className="pointer-events-none absolute bottom-4 right-4 hidden h-9 w-24 -rotate-[7deg] border border-[#d8cfb8] bg-[#fbf7ea] shadow-[0_1px_3px_rgba(0,0,0,0.18)] sm:block"
          style={{
            backgroundImage:
              "repeating-linear-gradient(0deg, transparent, transparent 6px, rgba(0,0,0,0.06) 7px), repeating-linear-gradient(90deg, transparent, transparent 6px, rgba(0,0,0,0.06) 7px)",
          }}
        />

        {/* 左上のテープ風ラベル */}
        {/* 本文（生成り紙の上）。eyebrow は無し（title から始める）。 */}
        <div className="relative z-10 flex min-h-[248px] flex-col justify-center px-5 py-11 sm:min-h-[280px] sm:py-12 sm:pl-[8%] sm:pr-[28%]">
          <EditablePlanTitle
            planId={planId}
            initialTitle={title}
            headingClassName={`${TITLE_SIZE} font-bold leading-[1.15] tracking-tight text-[#182233]`}
          />
          <HeroCopy cityGuideDescription={cityGuideDescription} />
          <Chips city={city} departureTiming={departureTiming} />
        </div>
      </div>
    </div>
  );
}

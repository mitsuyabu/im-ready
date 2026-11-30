/**
 * Plan トップ（/plans/[planId]）の「行き先／時期／テーマ」の表示文言と、ヒーロー背景に使う
 * 「都市画像」の小さな固定 registry（すべて pure・Anthropic 不使用）。
 * Hero chip と「このPlanについて」カードの両方から同じ helper を使い、都市抽出・月数抽出を重複実装しない。
 *
 * Hero 画像の判定キーは表示用の自由記述 city ではなく、Karte の正式な行き先 field
 * （schoolPrefs.preferredCity、certainty="stated" かつ conflict 中でない値）から page.tsx が渡す
 * `destinationCity`。
 *
 * **都市の判定そのものはこのファイルでは行わず、lib/planCover.ts の resolvePlanCoverKey に委譲する。**
 * My Page のカバー画像・My Plan の背景・AI 相談のサムネイルと同じ関数を通すことで、
 * 同じ Plan に対して画面ごとに別の都市が選ばれることが起きないようにしている
 *（以前はこのファイルと planCover.ts に別々の都市判定があり、
 *   「パース（シドニーより…）」のような自由記述で画面ごとに違う都市になっていた）。
 *
 * DB 化しない。今回対応するのは以下 6 都市のみ（それ以外は null → 呼び出し側は既存 CollageHero）:
 *   Gold Coast / Sydney / Melbourne / Brisbane / Cairns / Perth
 */

import { firstPhrase, resolvePlanCoverKey, type PlanCoverKey } from "@/lib/planCover";

// 表示用の短縮（先頭トークン）は都市判定と同じ切り出しでなければならないため、
// 実体は lib/planCover.ts に置き、従来どおりこのモジュールからも使えるように re-export する。
export { firstPhrase };

/** 文末の区切り（弱）。中黒・読点は残す（例:「学校情報収集・決定段階。…」→「学校情報収集・決定段階」）。 */
const SENTENCE_DELIMITERS = /[。！？\n]/;

/** free text の先頭 1 文だけ（テーマなど、意味を変えずに短くする用）。取れなければ trim 全体。 */
export function firstSentence(text: string): string {
  const head = text.trim().split(SENTENCE_DELIMITERS)[0].trim();
  return head.length > 0 ? head : text.trim();
}

/** 行き先 chip / Plan info の「行き先」表示文言：都市名だけ。 */
export function toCityChipText(city: string): string {
  return firstPhrase(city);
}

/** 時期 free text から月数を機械的に抽出。取れなければ null（具体値は捏造しない）。 */
export function departureMonths(departureTiming: string): number | null {
  const t = departureTiming.trim();
  const m = t.match(/(\d+)\s*(?:ヶ|ケ|か|カ|箇)?月/);
  if (m) return Number(m[1]);
  if (/半年/.test(t) && !/\d/.test(t)) return 6;
  return null;
}

/** Hero chip の出発表示：`出発まであと◯ヶ月`。月数不明なら先頭フレーズをそのまま。 */
export function toDepartureHeroText(departureTiming: string): string {
  const n = departureMonths(departureTiming);
  return n !== null ? `出発まであと${n}ヶ月` : firstPhrase(departureTiming);
}

/** 「このPlanについて」の出発表示：`◯ヶ月後`。月数不明なら先頭フレーズをそのまま。 */
export function toDeparturePlanInfoText(departureTiming: string): string {
  const n = departureMonths(departureTiming);
  return n !== null ? `${n}ヶ月後` : firstPhrase(departureTiming);
}

/** 「いまのテーマ」表示：decision.stage の先頭 1 文だけ（AI 要約しない）。 */
export function toThemeText(stage: string): string {
  return firstSentence(stage);
}

/**
 * Plan Home の Hero だけで使う「新しいビジュアル（v2）」の定義。
 *
 * 旧画像（水彩イラスト調・外周に navy の額縁が描き込まれている）はファイルを残したまま、
 * 参照先だけ v2 に差し替えている。元に戻すときは下の PLAN_HERO_CITY_IMAGES を
 * 旧パス（/plan-hero/<city>.webp）に戻すだけでよい。
 *
 * v2 は「写真とイラストの中間」で額縁が無いため、Hero 側の見せ方も変わる
 * （白いオーバーレイを薄く / 紙ノイズを載せない / mobile は画像と文字を縦に分ける）。
 *
 * **PC 用画像・モバイル用画像・object-position の対応はここ 1 か所だけで持つ。**
 * components/PlanTravelHero.tsx は planHeroV2Art(src) を引くだけで、
 * 都市名も Plan ID も画像パスも持たない（都市ごとのコンポーネントは作らない）。
 */
export type PlanHeroV2Art = {
  /** PC・タブレット用（元画像の構図・解像度のまま）。 */
  src: string;
  /** モバイル（< sm）用。元画像の右側＝ランドマーク側を切り出しただけのもの。 */
  mobileSrc: string;
  /**
   * sm〜lg の object-position。横幅が足りない帯域でランドマークが切れないように
   * 都市ごとに横位置を調整する（lg 以上は横のトリミングが起きないので縦位置だけ効く）。
   */
  objectClass: string;
  /** モバイルの帯（高さ 190px）での object-position。 */
  mobileObjectClass: string;
};

const PLAN_HERO_V2_ART: Record<string, PlanHeroV2Art> = {
  // シドニー: ハーバーブリッジ（左寄り）とオペラハウスの両方を入れたいので、
  // モバイルのトリミングだけ広め（x24%〜）、sm の横位置もやや左に寄せる。
  "/plan-hero/sydney-v2.webp": {
    src: "/plan-hero/sydney-v2.webp",
    mobileSrc: "/plan-hero/sydney-v2-mobile.webp",
    objectClass: "sm:object-[62%_34%] lg:object-[center_38%]",
    mobileObjectClass: "object-[50%_30%]",
  },
  // メルボルン: フリンダースストリート駅とトラムが右端にあるため、sm では右寄せ。
  "/plan-hero/melbourne-v2.webp": {
    src: "/plan-hero/melbourne-v2.webp",
    mobileSrc: "/plan-hero/melbourne-v2-mobile.webp",
    objectClass: "sm:object-[88%_34%] lg:object-[center_36%]",
    mobileObjectClass: "object-[50%_28%]",
  },
  // ブリスベン: ストーリーブリッジ（右）と高層ビル群（中央寄り）の両方を入れる。
  "/plan-hero/brisbane-v2.webp": {
    src: "/plan-hero/brisbane-v2.webp",
    mobileSrc: "/plan-hero/brisbane-v2-mobile.webp",
    objectClass: "sm:object-[80%_34%] lg:object-[center_36%]",
    mobileObjectClass: "object-[50%_26%]",
  },
  // ケアンズ: マリーナと街並みは右、山は中央寄り。ヤシは右上。
  "/plan-hero/cairns-v2.webp": {
    src: "/plan-hero/cairns-v2.webp",
    mobileSrc: "/plan-hero/cairns-v2-mobile.webp",
    objectClass: "sm:object-[78%_34%] lg:object-[center_36%]",
    mobileObjectClass: "object-[50%_30%]",
  },
  // パース: 高層ビル群とスワン川。エリザベスキーの橋は中央右。
  "/plan-hero/perth-v2.webp": {
    src: "/plan-hero/perth-v2.webp",
    mobileSrc: "/plan-hero/perth-v2-mobile.webp",
    objectClass: "sm:object-[74%_34%] lg:object-[center_36%]",
    mobileObjectClass: "object-[50%_30%]",
  },
  // ゴールドコースト: 承認済み。トリミングも object-position も変更しない。
  "/plan-hero/gold-coast-v2.webp": {
    src: "/plan-hero/gold-coast-v2.webp",
    mobileSrc: "/plan-hero/gold-coast-v2-mobile.webp",
    objectClass: "sm:object-[70%_34%] lg:object-[center_36%]",
    mobileObjectClass: "object-[50%_25%]",
  },
};

/** その Hero 画像の v2 定義（PC / モバイル / object-position）。v2 でなければ null。 */
export function planHeroV2Art(src: string | null | undefined): PlanHeroV2Art | null {
  return src != null ? (PLAN_HERO_V2_ART[src] ?? null) : null;
}

/** その Hero 画像が新しいビジュアル方向性（v2）かどうか。 */
export function isPlanHeroV2(src: string | null | undefined): boolean {
  return planHeroV2Art(src) !== null;
}

/**
 * 都市キー（lib/planCover.ts の PlanCoverKey）→ Hero 画像パス（/public 相対の URL）。
 * 対応 6 都市すべてが v2。旧画像（/plan-hero/<city>.webp）はファイルを残してある。
 *
 * Record<PlanCoverKey, string> なので、対応都市を増やしたときにこの画面だけ書き漏らすと
 * TypeScript が落ちる（都市ごとに表記揺れを並べ直す必要も無くなり、エイリアスの二重管理も消える）。
 */
const PLAN_HERO_CITY_IMAGES: Record<PlanCoverKey, string> = {
  sydney: "/plan-hero/sydney-v2.webp",
  melbourne: "/plan-hero/melbourne-v2.webp",
  brisbane: "/plan-hero/brisbane-v2.webp",
  goldcoast: "/plan-hero/gold-coast-v2.webp",
  cairns: "/plan-hero/cairns-v2.webp",
  perth: "/plan-hero/perth-v2.webp",
};

/**
 * 行き先として選択されている都市に対応する Hero 画像パス。対応が無ければ null。
 * 都市の判定は共通の resolvePlanCoverKey（My Page のカバー画像と同じ関数）に委譲する。
 * fake data は返さない（画像はあくまで visual で、国・ビザ・期間等は一切推測しない）。
 */
export function getPlanHeroImage(destinationCity: string | null | undefined): string | null {
  const key = resolvePlanCoverKey(destinationCity);
  if (key === null) return null;
  return PLAN_HERO_CITY_IMAGES[key];
}

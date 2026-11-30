/**
 * Planカードのcover画像を、karte.schoolPrefs.preferredCity（stated限定）から
 * 決定的に選ぶための純粋関数群。AI・曖昧検索・外部画像APIは使わない。固定lookupのみ。
 *
 * 対象都市は lib/data/cities.ts（AUSTRALIA_CITIES）に実在する6都市に限定している
 * （このサービスが現時点で実際に扱っている都市のみを対象にし、架空の都市を追加しない）。
 *
 * 実画像は public/plan-covers/<key>.png として6都市分すべて配置済み（元ファイルは拡張子.jpgだったが
 * 中身は実際にはPNGだったため、配置時に.pngへ揃えている）。AVAILABLE_COVER_KEYSに無いkeyは
 * 今後同じ命名規則で画像を追加すれば、このSetへ1行足すだけで自動的に使われるようになる。
 * 対応するファイルが無いkeyは常にgradient fallbackへ倒れる（画像が無くてカードが壊れることはない）。
 */

export type PlanCoverKey = "sydney" | "melbourne" | "brisbane" | "goldcoast" | "cairns" | "perth";

/**
 * lib/data/cities.ts の AUSTRALIA_CITIES と対応する英語表記・日本語表記のエイリアス。
 * **都市の表記ゆれを持ってよいのはこの表だけ**（画面ごとに別の対応表を作らない）。
 * 対応都市を増やすときは、ここと各画面の画像表にだけ追記すればよい。
 */
export const CITY_ALIASES: Record<PlanCoverKey, string[]> = {
  sydney: ["sydney", "シドニー"],
  melbourne: ["melbourne", "メルボルン"],
  brisbane: ["brisbane", "ブリスベン"],
  goldcoast: ["gold coast", "goldcoast", "ゴールドコースト"],
  cairns: ["cairns", "ケアンズ"],
  perth: ["perth", "パース"],
};

/**
 * 説明文が始まる区切り（強）。半角スペースは含めない（"Gold Coast" の語内スペースを割らないため）。
 * 都市判定（resolvePlanCoverKey）と表示用の短縮（firstPhrase）で同じ区切りを使う。
 */
const DESCRIPTION_DELIMITERS = /[。、，,.．（(／/・\n]/;

/**
 * free text の先頭トークンだけ（都市名・時期など、1 語相当を取り出す用）。取れなければ trim 全体。
 * 表示用の短縮にも使うため、lib/planHeroImage.ts からそのまま re-export している
 *（表示に出る都市名と、画像の判定に使う都市名を必ず同じ切り出しにするため）。
 */
export function firstPhrase(text: string): string {
  const head = text.trim().split(DESCRIPTION_DELIMITERS)[0].trim();
  return head.length > 0 ? head : text.trim();
}

/** 空白の連続・前後空白・英字の大文字小文字だけを揃える。表記そのものの意味解釈はしない */
function normalize(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

/**
 * 正規化済みエイリアス → cover key の逆引き表。CITY_ALIASES から機械的に作るので、
 * 都市を増やすときに書き足す場所は CITY_ALIASES の 1 か所だけでよい。
 * 同じ表記が 2 都市に重複していないことは scripts/test-plan-city-image.ts が検証する。
 */
const KEY_BY_ALIAS: ReadonlyMap<string, PlanCoverKey> = new Map(
  (Object.entries(CITY_ALIASES) as [PlanCoverKey, string[]][]).flatMap(([key, aliases]) =>
    aliases.map((alias) => [normalize(alias), key] as [string, PlanCoverKey]),
  ),
);

/**
 * preferredCity の文字列から対応する cover key を決定的に返す。
 * 一致しない場合は null（呼び出し側で fallback 表示にする）。
 *
 * **このサービスで「自由記述の行き先 → 都市」を判定する唯一の実装**。
 * My Page のカバー画像 / Plan Home のヒーロー画像 / My Plan の背景 / AI 相談のサムネイル /
 * 都市ガイド文 / 都市リファレンスは、すべてこの関数を通って同じ都市になる。
 *
 * preferredCity は自由記述なので、「パース（シドニーより物価が安い）」のように
 * **別の都市名を含む理由文が続くことがある**。そのため判定は次の 2 段だけに限定する:
 *   1. 説明文が始まる区切りで切った **先頭の都市名トークン** だけを見る
 *   2. そのトークンと alias の **完全一致** だけを認める（部分一致は一切しない）
 *
 * 部分一致を許すと、上の例が sydney になり、画面に出ている都市名（先頭トークン＝パース）と
 * 画像が食い違う。エイリアス側への部分一致（"s" → sydney、"ー" → sydney）も同時に防ぐ。
 * 先頭トークンが都市名でない長文（"西オーストラリアの落ち着いた街"）は、
 * 他都市の画像を出すより null を返して中立の既定デザインへ倒す方を選ぶ。
 */
export function resolvePlanCoverKey(preferredCity: string | null | undefined): PlanCoverKey | null {
  if (!preferredCity) return null;
  const head = normalize(preferredCity.split(DESCRIPTION_DELIMITERS)[0]);
  if (!head) return null;
  return KEY_BY_ALIAS.get(head) ?? null;
}

const COVER_BASE_PATH = "/plan-covers";

/**
 * 実画像ファイルが public/plan-covers/ に用意されているcover keyの一覧。
 * 6都市すべての画像を配置済みのため全件有効化している。今後対応都市を増やす場合は、
 * 画像ファイルを追加した上で対応するkeyをここへ足すだけでよい。
 */
const AVAILABLE_COVER_KEYS = new Set<PlanCoverKey>([
  "sydney",
  "melbourne",
  "brisbane",
  "goldcoast",
  "cairns",
  "perth",
]);

export type PlanCoverImage = {
  key: PlanCoverKey | null;
  /** 実画像が用意されているときだけ非null。無ければ呼び出し側はgradient等のfallbackを使う */
  imageSrc: string | null;
};

/**
 * certainty==="stated"の都市文字列を渡すこと（呼び出し側で判定済みの値を想定）。
 * inferred/unknownの都市はこの関数に渡さないこと。
 */
export function getPlanCoverImage(preferredCity: string | null | undefined): PlanCoverImage {
  const key = resolvePlanCoverKey(preferredCity);
  if (!key || !AVAILABLE_COVER_KEYS.has(key)) {
    return { key, imageSrc: null };
  }
  return { key, imageSrc: `${COVER_BASE_PATH}/${key}.png` };
}

/* ------------------------------------------------------------------ */
/* My Plan ヒーローカードの背景画像                                     */
/* ------------------------------------------------------------------ */

/**
 * My Plan 上部サマリーカードの背景に敷く都市の雰囲気画像。
 * 都市判定は既存の resolvePlanCoverKey をそのまま再利用する（マッチングを重複実装しない）。
 * ファイル名だけ cover key と綴りが違う（goldcoast → gold-coast.png）ため、ここで対応付ける。
 * 対応が無い都市 / 都市未設定は null（呼び出し側は従来の淡いグリーン背景へ fallback）。
 */
const MY_PLAN_HERO_FILE: Record<PlanCoverKey, string> = {
  sydney: "sydney.png",
  melbourne: "melbourne.png",
  brisbane: "brisbane.png",
  goldcoast: "gold-coast.png",
  cairns: "cairns.png",
  perth: "perth.png",
};

export function getMyPlanHeroImage(city: string | null | undefined): string | null {
  const key = resolvePlanCoverKey(city);
  if (!key) return null;
  return `/images/my-plan/${MY_PLAN_HERO_FILE[key]}`;
}

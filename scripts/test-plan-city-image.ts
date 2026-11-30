/**
 * 「Plan の行き先」と「各画面に出る都市画像」が食い違わないことの回帰テスト。
 *
 *   npx tsx scripts/test-plan-city-image.ts
 *
 * 背景（このテストができた理由）:
 *   My Page で「パース」と表示されている Plan に、シドニーの写真が出ていた。
 *   原因は lib/planCover.ts の resolvePlanCoverKey が、自由記述の preferredCity 全体に対して
 *   **双方向の部分一致**（normalized.includes(alias) / alias.includes(normalized)）で都市を
 *   探していたこと。「パース（シドニーより物価が安い）」のような理由つきの自由記述だと、
 *   先に走査される sydney が当たってしまい、画面の都市名（先頭トークン＝パース）と食い違った。
 *
 * 固定したいこと:
 *   1. 全 6 都市が、正しい都市の画像パスに解決される（日本語表記・英語表記のどちらでも同じ）
 *   2. 他都市の都市名を含む自由記述でも、先頭の都市名が選ばれる（パースにシドニーが出ない）
 *   3. 異なる都市に同じ画像ファイルが割り当てられていない／画像が実在する
 *   4. 都市未定・対応外都市では、他都市の画像ではなく fallback（null）になる
 *   5. 行き先を変更したら、全画面の画像がその都市へ切り替わる（保存された画像を持たない）
 *   6. Plan タイトルや並び順に依存しない
 *   7. 都市判定の実装はアプリ全体で 1 つだけ（画面ごとに別実装を作らない）
 *
 * 純粋関数とファイルの存在・内容だけを見る（描画・DB アクセスはしない）。
 */

import { existsSync, readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import {
  CITY_ALIASES,
  getMyPlanHeroImage,
  getPlanCoverImage,
  resolvePlanCoverKey,
  type PlanCoverKey,
} from "../lib/planCover";
import { getPlanHeroImage } from "../lib/planHeroImage";
import { getCityGuideDescription } from "../lib/cityGuide";
import { toCityKey, CITY_LABELS } from "../lib/cityReference";
import { extractCitiesFromText } from "../lib/cityReferenceIntent";

let pass = 0;
let fail = 0;

function assert(condition: boolean, message: string) {
  if (condition) {
    pass++;
    console.log(`  OK   ${message}`);
  } else {
    fail++;
    console.error(`  FAIL ${message}`);
  }
}

function stripComments(code: string): string {
  return code
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, " ")
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/^[ \t]*\/\/.*$/gm, " ");
}

/** 各画面がその都市に対して出す画像（public 相対パス）。 */
function imagesFor(city: string | null) {
  return {
    cover: getPlanCoverImage(city).imageSrc, // My Page / AI 相談ヘッダ / Plan 一覧
    myPlan: getMyPlanHeroImage(city), // My Plan のヒーロー背景
    hero: getPlanHeroImage(city), // Plan Home のヒーロー
  };
}

const KEYS: PlanCoverKey[] = ["sydney", "melbourne", "brisbane", "goldcoast", "cairns", "perth"];

/** 都市ごとの「正解」。ここだけが期待値の定義。 */
const EXPECTED: Record<PlanCoverKey, { ja: string; en: string; cover: string; myPlan: string; hero: string }> = {
  sydney: {
    ja: "シドニー", en: "Sydney",
    cover: "/plan-covers/sydney.png", myPlan: "/images/my-plan/sydney.png", hero: "/plan-hero/sydney-v2.webp",
  },
  melbourne: {
    ja: "メルボルン", en: "Melbourne",
    cover: "/plan-covers/melbourne.png", myPlan: "/images/my-plan/melbourne.png", hero: "/plan-hero/melbourne-v2.webp",
  },
  brisbane: {
    ja: "ブリスベン", en: "Brisbane",
    cover: "/plan-covers/brisbane.png", myPlan: "/images/my-plan/brisbane.png", hero: "/plan-hero/brisbane-v2.webp",
  },
  goldcoast: {
    ja: "ゴールドコースト", en: "Gold Coast",
    cover: "/plan-covers/goldcoast.png", myPlan: "/images/my-plan/gold-coast.png", hero: "/plan-hero/gold-coast-v2.webp",
  },
  cairns: {
    ja: "ケアンズ", en: "Cairns",
    cover: "/plan-covers/cairns.png", myPlan: "/images/my-plan/cairns.png", hero: "/plan-hero/cairns-v2.webp",
  },
  perth: {
    ja: "パース", en: "Perth",
    cover: "/plan-covers/perth.png", myPlan: "/images/my-plan/perth.png", hero: "/plan-hero/perth-v2.webp",
  },
};

console.log("Test 1: 全 6 都市が正しい画像パスに対応する（日本語・英語で同じ都市）");
{
  for (const key of KEYS) {
    const e = EXPECTED[key];
    for (const [label, input] of [["日本語", e.ja], ["英語", e.en]] as const) {
      assert(resolvePlanCoverKey(input) === key, `${e.ja}（${label}）→ ${key}`);
      const img = imagesFor(input);
      assert(img.cover === e.cover, `${e.ja}（${label}）の My Page カバー = ${e.cover}`);
      assert(img.myPlan === e.myPlan, `${e.ja}（${label}）の My Plan 背景 = ${e.myPlan}`);
      assert(img.hero === e.hero, `${e.ja}（${label}）の Plan Home ヒーロー = ${e.hero}`);
    }
    // 大文字小文字・前後空白・全角スペースの揺れを吸収する
    assert(resolvePlanCoverKey(`  ${e.en.toUpperCase()}  `) === key, `${e.ja}: 大文字・前後空白でも同じ都市`);
  }
}

console.log("");
console.log("Test 2: パースにシドニーの画像が割り当てられない（今回の不具合そのもの）");
{
  // 「都市名 ＋ 他都市に触れる理由文」。画面に出る都市名は先頭トークンなので、画像もそれに従う。
  const reasonedPerth = [
    "パース（シドニーより物価が安い）",
    "パース。シドニーは都会すぎると感じた",
    "パース、シドニーやメルボルンとも迷っています",
    "パース/シドニー経由で検討中のためパース希望",
    "パース・シドニー両方見たがパースにする",
  ];
  for (const city of reasonedPerth) {
    const img = imagesFor(city);
    assert(resolvePlanCoverKey(city) === "perth", `「${city}」→ perth`);
    assert(img.cover === "/plan-covers/perth.png", `「${city}」のカバーがシドニーにならない`);
    assert(img.hero === "/plan-hero/perth-v2.webp", `「${city}」のヒーローがシドニーにならない`);
    assert(
      getCityGuideDescription(city) === getCityGuideDescription("パース"),
      `「${city}」の都市ガイド文もパースのまま`,
    );
  }
  // 他都市でも同じ（先頭の都市が勝ち、後ろの都市名に引きずられない）
  assert(resolvePlanCoverKey("ケアンズ。シドニーも候補だった") === "cairns", "ケアンズ＋シドニー言及 → cairns");
  assert(resolvePlanCoverKey("ゴールドコースト。都会すぎず海が近く過ごしやすそう") === "goldcoast", "ゴールドコースト＋理由文 → goldcoast");
  assert(resolvePlanCoverKey("メルボルン、カフェ文化が好きなので") === "melbourne", "メルボルン＋理由文 → melbourne");

  // エイリアス側への部分一致（短すぎる入力が特定都市に化ける）も起きない
  for (const junk of ["s", "e", "ー", "ン", "pe", "syd", "メル"]) {
    assert(resolvePlanCoverKey(junk) === null, `断片「${junk}」はどの都市にもならない`);
  }
  // どの都市とも決められない書き方は、どちらか一方を勝手に選ばない
  for (const ambiguous of ["シドニーよりパースに惹かれています", "シドニーかメルボルン"]) {
    assert(resolvePlanCoverKey(ambiguous) === null, `「${ambiguous}」は都市を勝手に決めない`);
  }
}

console.log("");
console.log("Test 3: 画像ファイルが実在し、異なる都市に同じファイルが割り当てられていない");
{
  const seen = new Map<string, string>();
  for (const key of KEYS) {
    const e = EXPECTED[key];
    for (const [screen, src] of [["cover", e.cover], ["myPlan", e.myPlan], ["hero", e.hero]] as const) {
      const file = `public${src}`;
      assert(existsSync(file), `${key} の ${screen} 画像が実在する（${src}）`);
      const prev = seen.get(src);
      assert(prev === undefined, `${src} が ${key} 専用（${prev ?? "重複なし"}）`);
      seen.set(src, key);
    }
  }

  // ファイル名だけでなく中身でも重複を見る（perth.png の中身がシドニーのコピーだと気づけない対策）。
  // 同一ディレクトリ内でバイト列が一致する = 取り違えてコピーした可能性が高い。
  for (const dir of ["public/plan-covers", "public/images/my-plan", "public/plan-hero"]) {
    const byHash = new Map<string, string[]>();
    for (const name of readdirSync(dir).filter((n) => /\.(png|webp|jpg|jpeg)$/i.test(n))) {
      const h = createHash("md5").update(readFileSync(`${dir}/${name}`)).digest("hex");
      byHash.set(h, [...(byHash.get(h) ?? []), name]);
    }
    const dupes = [...byHash.values()].filter((names) => names.length > 1);
    assert(dupes.length === 0, `${dir}: 中身が同一の画像が無い${dupes.length ? ` → ${JSON.stringify(dupes)}` : ""}`);
  }
}

console.log("");
console.log("Test 4: 都市未定・対応外都市では他都市の画像を出さない");
{
  for (const city of [null, undefined, "", "   ", "未定", "まだ決めていない", "どこでもいい"]) {
    const img = imagesFor(city ?? null);
    assert(resolvePlanCoverKey(city) === null, `${JSON.stringify(city)} → 都市なし`);
    assert(img.cover === null && img.myPlan === null && img.hero === null, `${JSON.stringify(city)} → 全画面 fallback`);
  }
  // 日本語・英語の対応外都市（別の国も含む）。6 都市のどれかに寄せない。
  for (const city of ["ロンドン", "London", "バンクーバー", "Vancouver", "オークランド", "Auckland", "ダーウィン", "Darwin", "アデレード", "Adelaide", "ホバート", "Hobart"]) {
    const img = imagesFor(city);
    assert(resolvePlanCoverKey(city) === null, `対応外「${city}」→ 都市なし`);
    assert(img.cover === null && img.myPlan === null && img.hero === null, `対応外「${city}」→ 全画面 fallback`);
    assert(getCityGuideDescription(city) === null, `対応外「${city}」→ 都市ガイド文も出さない`);
  }
}

console.log("");
console.log("Test 5: 行き先を変更すると全画面の画像が切り替わる");
{
  // 画像は毎回 Karte の行き先から算出する（保存された画像を持たない）ため、
  // 「同じ関数に新しい都市を渡したら必ず新しい都市の画像になる」ことを全組み合わせで確認する。
  for (const from of KEYS) {
    for (const to of KEYS) {
      if (from === to) continue;
      const before = imagesFor(EXPECTED[from].ja);
      const after = imagesFor(EXPECTED[to].ja);
      assert(
        after.cover === EXPECTED[to].cover && after.myPlan === EXPECTED[to].myPlan && after.hero === EXPECTED[to].hero,
        `${EXPECTED[from].ja} → ${EXPECTED[to].ja}: 3 画面とも ${to} の画像になる`,
      );
      assert(
        before.cover !== after.cover && before.myPlan !== after.myPlan && before.hero !== after.hero,
        `${EXPECTED[from].ja} → ${EXPECTED[to].ja}: 変更前の画像が残らない`,
      );
    }
  }

  // 保存された画像（DB 列・localStorage 等）が都市より優先されることが無いこと。
  // 画像パスを持つ列がスキーマに無く、コンポーネントが引数以外から画像を決めていないことで担保する。
  const migrations = readdirSync("supabase/migrations")
    .map((f) => readFileSync(`supabase/migrations/${f}`, "utf8"))
    .join("\n");
  assert(
    !/\b(cover_image|cover_url|hero_image|image_url|image_path|thumbnail_url)\b/.test(migrations),
    "DB に Plan の画像パスを保存する列が無い（古い保存値が都市より優先されない）",
  );
  for (const file of ["components/HomePlanCard.tsx", "components/PlanCard.tsx", "components/PlanListRow.tsx", "components/MyPlan.tsx", "components/Chat.tsx"]) {
    const code = stripComments(readFileSync(file, "utf8"));
    assert(
      !/localStorage\.[gs]etItem\(\s*["'`][^"'`]*(cover|image|hero)/i.test(code),
      `${file}: 画像を localStorage に保存・復元していない`,
    );
  }
}

console.log("");
console.log("Test 6: Plan タイトル・並び順に依存しない");
{
  // 都市未定の Plan はタイトルに都市名があっても画像を出さない（タイトルからの推測をしない）。
  for (const file of ["components/HomePlanCard.tsx", "components/PlanCard.tsx", "components/PlanListRow.tsx"]) {
    const code = stripComments(readFileSync(file, "utf8"));
    assert(
      !/getPlanCoverImage\(\s*(plan\.)?(title|index)/.test(code),
      `${file}: カバー画像をタイトル・連番から決めていない`,
    );
  }
  const homeCard = stripComments(readFileSync("components/HomePlanCard.tsx", "utf8"));
  assert(
    homeCard.includes("getPlanCoverImage(plan.city)"),
    "HomePlanCard: カバー画像は表示中の行き先（plan.city）だけから決まる",
  );
  // 並び順（index）は装飾 variant にしか使っていない
  assert(
    /homePlanCardVariant\(plan\.index - 1\)/.test(homeCard) && !/variant[^\n]*coverImage/.test(homeCard),
    "HomePlanCard: 並び順は装飾トーンのみに使い、画像選択には使わない",
  );
}

console.log("");
console.log("Test 7: 都市判定の実装はアプリ全体で 1 つだけ");
{
  const planCover = readFileSync("lib/planCover.ts", "utf8");
  const heroRegistry = readFileSync("lib/planHeroImage.ts", "utf8");

  assert(
    /export function resolvePlanCoverKey/.test(planCover),
    "都市判定の実体は lib/planCover.ts の resolvePlanCoverKey",
  );
  assert(
    heroRegistry.includes("resolvePlanCoverKey(destinationCity)"),
    "Plan Home のヒーローも共通の resolvePlanCoverKey を通る",
  );
  assert(
    !/normalizeDestinationCity/.test(heroRegistry),
    "lib/planHeroImage.ts に独自の都市正規化が残っていない",
  );
  assert(
    heroRegistry.includes("Record<PlanCoverKey, string>"),
    "ヒーロー画像の表は PlanCoverKey で網羅（都市を増やしてこの画面だけ書き漏らすと型で落ちる）",
  );
  // 都市名の表記ゆれ（エイリアス）を持ってよいのは planCover.ts だけ
  for (const file of ["lib/planHeroImage.ts", "lib/cityGuide.ts", "lib/cityReference.ts", "components/HomePlanCard.tsx", "components/PlanTravelHero.tsx"]) {
    const code = stripComments(readFileSync(file, "utf8"));
    const jaAliasAsKey = /["']?(シドニー|メルボルン|ブリスベン|ゴールドコースト|ケアンズ|パース)["']?\s*:/.test(code);
    assert(
      !jaAliasAsKey || file === "lib/cityReference.ts",
      `${file}: 日本語の都市名を判定キーとして持っていない`,
    );
  }
  // 部分一致での都市判定が復活していないこと（今回の原因そのもの）
  assert(
    !/normalized\.includes\(normalizedAlias\)|normalizedAlias\.includes\(normalized\)/.test(planCover),
    "resolvePlanCoverKey が双方向の部分一致に戻っていない",
  );

  // エイリアス表に重複が無い（同じ表記が 2 都市に割り当てられていない）
  const aliasOwner = new Map<string, PlanCoverKey>();
  for (const [key, aliases] of Object.entries(CITY_ALIASES) as [PlanCoverKey, string[]][]) {
    for (const alias of aliases) {
      const n = alias.trim().toLowerCase();
      assert(!aliasOwner.has(n), `エイリアス「${alias}」が ${key} 専用（重複なし）`);
      aliasOwner.set(n, key);
    }
  }
  assert(KEYS.every((k) => k in CITY_ALIASES), "エイリアス表に 6 都市すべてがある");
}

console.log("");
console.log("Test 8: 都市リファレンス・AI 相談の都市判定も同じ結果になる");
{
  for (const key of KEYS) {
    const e = EXPECTED[key];
    assert(toCityKey(e.ja) === key, `都市リファレンス: ${e.ja} → ${key}`);
    assert(toCityKey(e.en) === key, `都市リファレンス: ${e.en} → ${key}`);
    assert(CITY_LABELS[key] === e.ja, `都市ラベル: ${key} = ${e.ja}`);
    // 発言からの都市抽出（AI 相談）も同じキーに解決される
    assert(
      extractCitiesFromText(`${e.ja}の家賃はどれくらい？`).includes(key),
      `発言抽出: 「${e.ja}の家賃…」→ ${key}`,
    );
  }
  // 理由つきの自由記述でも、都市ガイド文は先頭の都市のものになる
  assert(
    getCityGuideDescription("パース（シドニーより物価が安い）")?.startsWith("パース") === true,
    "都市ガイド文もパースのまま（シドニーの説明にならない）",
  );
}

console.log("");
console.log(`passed: ${pass} / failed: ${fail}`);
if (fail > 0) process.exit(1);

/**
 * Plan Home のヒーロー画像（都市別）の確認スクリプト。
 *
 *   npx tsx scripts/test-plan-hero-image.ts
 *
 * 固定したいこと:
 *   1. 対応 6 都市すべてが新しいビジュアル（v2）を使っている
 *   2. 各都市に PC 用とモバイル用の画像があり、形式・容量が揃っている
 *   3. 旧画像のファイルは 6 都市ぶんすべて残っている（いつでも戻せる）
 *   4. PC 用 / モバイル用 / object-position の対応は lib/planHeroImage.ts の 1 か所だけ。
 *      コンポーネントに都市名・画像パス・Plan ID をハードコードしない
 *   5. 都市未定・未対応都市は従来のフォールバック
 *   6. 差し替えは Plan Home のヒーローだけ。My Page / My Plan / AI相談 の都市画像は別系統
 *
 * ソースとファイルの存在を見て検査する（描画・DB アクセスはしない）。
 */

import { existsSync, statSync, readFileSync } from "node:fs";
import { getPlanHeroImage, isPlanHeroV2, planHeroV2Art } from "../lib/planHeroImage";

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

const hero = readFileSync("components/PlanTravelHero.tsx", "utf8");
const heroCode = stripComments(hero);
const registry = readFileSync("lib/planHeroImage.ts", "utf8");

/** 対応 6 都市（日本語キー / 英語キー / 画像の slug）。 */
const CITIES: { ja: string; en: string; slug: string }[] = [
  { ja: "シドニー", en: "Sydney", slug: "sydney" },
  { ja: "メルボルン", en: "Melbourne", slug: "melbourne" },
  { ja: "ブリスベン", en: "Brisbane", slug: "brisbane" },
  { ja: "ケアンズ", en: "Cairns", slug: "cairns" },
  { ja: "パース", en: "Perth", slug: "perth" },
  { ja: "ゴールドコースト", en: "Gold Coast", slug: "gold-coast" },
];

console.log("Test 1: 対応 6 都市すべてが新しい画像（v2）になっている");
{
  for (const { ja, en, slug } of CITIES) {
    const expected = `/plan-hero/${slug}-v2.webp`;
    assert(getPlanHeroImage(ja) === expected, `「${ja}」→ ${expected}`);
    assert(getPlanHeroImage(en) === expected, `「${en}」→ ${expected}`);
    assert(isPlanHeroV2(expected), `${slug}: v2 として判定される`);
  }
  // 自由記述（都市名のあとに理由が続く）でも先頭トークンで判定される
  assert(
    getPlanHeroImage("ゴールドコースト。海が近くて暮らしやすそう") === "/plan-hero/gold-coast-v2.webp",
    "自由記述でも先頭の都市名で判定する（既存の正規化ロジックのまま）",
  );
  assert(
    getPlanHeroImage("シドニー、都会の方が刺激がありそう") === "/plan-hero/sydney-v2.webp",
    "読点区切りの自由記述でも判定できる",
  );
}

console.log("Test 2: PC 用・モバイル用の画像が揃っていて、形式と容量が適切");
{
  for (const { slug } of CITIES) {
    for (const suffix of ["-v2.webp", "-v2-mobile.webp"]) {
      const file = `public/plan-hero/${slug}${suffix}`;
      assert(existsSync(file), `${slug}${suffix} がある`);
      if (!existsSync(file)) continue;
      const kb = statSync(file).size / 1024;
      assert(kb < 200, `${slug}${suffix} は 200KB 未満（実測 ${Math.round(kb)}KB）`);
      // WebP のマジックナンバー（RIFF....WEBP）
      const head = readFileSync(file).subarray(0, 12);
      assert(
        head.toString("ascii", 0, 4) === "RIFF" && head.toString("ascii", 8, 12) === "WEBP",
        `${slug}${suffix} は WebP 形式`,
      );
    }
  }
}

console.log("Test 3: 旧画像は 6 都市ぶんすべて残してある（いつでも戻せる）");
{
  for (const { slug } of CITIES) {
    assert(
      existsSync(`public/plan-hero/${slug}.webp`),
      `旧 ${slug}.webp を削除・上書きしていない`,
    );
  }
  assert(
    registry.includes("/plan-hero/<city>.webp"),
    "戻し方（旧パスの形）がコード内のコメントに残っている",
  );
}

console.log("Test 4: PC / モバイル / object-position の対応は registry 1 か所だけ");
{
  for (const { slug } of CITIES) {
    const art = planHeroV2Art(`/plan-hero/${slug}-v2.webp`);
    assert(art !== null, `${slug}: v2 の定義がある`);
    if (!art) continue;
    assert(art.mobileSrc === `/plan-hero/${slug}-v2-mobile.webp`, `${slug}: モバイル画像の対応が正しい`);
    assert(/^sm:object-\[.+\] lg:object-\[.+\]$/.test(art.objectClass), `${slug}: PC の object-position がある`);
    assert(/^object-\[.+\]$/.test(art.mobileObjectClass), `${slug}: モバイルの object-position がある`);
  }
  // コンポーネント側は registry を引くだけ
  assert(heroCode.includes("const art = planHeroV2Art(src)"), "コンポーネントは registry から引く");
  assert(heroCode.includes("src={art.mobileSrc}"), "モバイル画像は registry 由来");
  assert(heroCode.includes("${art.mobileObjectClass}") && heroCode.includes("${art.objectClass}"), "object-position も registry 由来");
  for (const word of ["plan-hero/", "シドニー", "メルボルン", "ブリスベン", "ケアンズ", "パース", "ゴールドコースト", "a3207d63"]) {
    assert(!heroCode.includes(word), `コンポーネントに「${word}」をハードコードしていない`);
  }
  // 都市ごとのコンポーネントを増やしていない
  const heroFns = (hero.match(/function (\w*Hero\w*)\(/g) ?? []).map((m) =>
    m.replace("function ", "").replace("(", ""),
  );
  assert(
    heroFns.join(",") === "HeroCopy,PlanTravelHero,CityImageHero,CollageHero",
    `Hero 関連の関数は従来どおり 4 つだけ（都市ごとのコンポーネントを作っていない）: ${heroFns.join(",")}`,
  );
}

console.log("Test 5: 都市未定・未対応都市のフォールバックは従来どおり");
{
  for (const none of [null, undefined, "", "まだ決めていない", "ロンドン"]) {
    assert(getPlanHeroImage(none) === null, `対応外（${String(none)}）は画像を返さない`);
  }
  assert(!isPlanHeroV2(null) && !isPlanHeroV2("/plan-hero/sydney.webp"), "旧画像・null は v2 ではない");
  assert(hero.includes("<CollageHero {...props} />"), "画像が無いときは従来のコラージュ Hero のまま");
  assert(heroCode.includes("getPlanHeroImage(props.destinationCity)"), "画像の決め方（既存の都市判定）は不変");
}

console.log("Test 6: 差し替えは Plan Home のヒーローだけ");
{
  assert(
    !readFileSync("components/HomePlanCard.tsx", "utf8").includes("plan-hero/"),
    "My Page の Plan カードは別系統（plan-covers）のまま",
  );
  assert(
    !readFileSync("components/MyPlan.tsx", "utf8").includes("plan-hero/"),
    "My Plan は別系統（images/my-plan）のまま",
  );
  assert(
    !readFileSync("components/Chat.tsx", "utf8").includes("plan-hero/"),
    "AI相談のサムネイルは別系統（plan-covers）のまま",
  );
  const planCover = readFileSync("lib/planCover.ts", "utf8");
  assert(!planCover.includes("-v2"), "他画面の都市画像の解決（planCover）には手を入れていない");
}

console.log("Test 7: v2 の見せ方（額縁なし・白オーバーレイは控えめ・モバイルは都市を隠さない）");
{
  assert(heroCode.includes("rounded-[24px] bg-white"), "地色は白（生成り・額縁は作らない）");
  const v2Block = heroCode.slice(heroCode.indexOf("if (art) {"), heroCode.indexOf('bg-[#eef2f4]'));
  assert(!v2Block.includes("GRAIN"), "v2 には紙ノイズを重ねない");
  assert(v2Block.includes('h-[190px] w-full sm:hidden'), "モバイルは 190px の画像帯を独立させ、文字と重ねない");
  assert(
    v2Block.includes("from-white/85 via-white/35 to-transparent"),
    "sm 以上の白オーバーレイは左側だけ・控えめ",
  );
  assert(v2Block.includes("object-cover"), "画像は object-cover のみ（引き伸ばさない）");
  assert(!v2Block.includes("object-fill") && !v2Block.includes("scale-"), "拡大・変形はしていない");
  // 旧デザイン（未対応都市のコラージュ Hero）はそのまま
  assert(
    hero.includes("from-[#fffaf0]/95 via-[#fffaf0]/58 to-transparent"),
    "従来 Hero の warm overlay は残っている",
  );
  assert(hero.includes("backgroundImage: GRAIN"), "従来 Hero の紙ノイズも残っている");
}

console.log("Test 8: 表示する内容（タイトル・説明・行き先・出発まで）を変えていない");
{
  assert(heroCode.includes("<EditablePlanTitle"), "Plan タイトルの編集はそのまま");
  assert(heroCode.includes("<HeroCopy cityGuideDescription={cityGuideDescription} v2 />"), "都市の説明文はそのまま");
  assert(heroCode.includes("<Chips city={city} departureTiming={departureTiming} v2 />"), "行き先・出発までの表示はそのまま");
  assert(
    heroCode.includes("toCityChipText(city)") && heroCode.includes("toDepartureHeroText(departureTiming)"),
    "文言の組み立ては共通 helper のまま",
  );
}

console.log("");
console.log(`passed: ${pass} / failed: ${fail}`);
if (fail > 0) process.exit(1);

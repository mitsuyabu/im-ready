/**
 * Plan Home のカード配置の確認スクリプト。
 *
 *   npx tsx scripts/test-plan-home-layout.ts
 *
 * 固定したいこと:
 *   1. 主要機能は 4 つ（AI相談 / Worksheet / My Plan / Documents）。PC（lg 以上）は 2×2 で、
 *      **上段・下段を含む 4 枚すべての高さが揃う**（auto-rows-fr ＋ h-full。固定 px は使わない）
 *   2. 4 枚の骨格（余白・アイコンタイル・タイトル位置・説明文の開始位置・CTA の位置）は
 *      共通コンポーネント 1 か所で決めており、カードごとに変えていない
 *   3. AI相談カードから「最終相談日」の表示が無くなっている（データ取得側は壊していない）
 *   4. Worksheet の補助情報 2 つ（回答進捗 / AI相談からの候補）が横並びで、
 *      同じ強さで主張していない。候補 0 件なら何も出さない
 *   5. カードの中身（文言・route）と取得ロジックは意図どおり
 *   6. デザイン: 白地 + 薄い border + 控えめな影。機能別カラーはアイコン背景だけ、
 *      主要操作だけが蛍光ライム
 *   7. Comparison Board は主要機能カードの下に、本文幅いっぱいの独立モジュールとして残る
 *
 * server component / client component のソースを読んで検査する（描画・DB アクセスはしない）。
 */

import { readFileSync } from "node:fs";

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

const src = readFileSync("app/plans/[planId]/page.tsx", "utf8");
/**
 * 主要機能カードは components/PlanHomeFeatureCards.tsx に切り出した。
 * 「カードの中身」の検査はこちらを見る（ページ側はヒーロー・Journey・Board・フッターだけ）。
 */
const cards = readFileSync("components/PlanHomeFeatureCards.tsx", "utf8");
const progress = readFileSync("components/PlanWorksheetProgress.tsx", "utf8");

/**
 * 「もう X をしていない」を検査するときに使う。日本語の説明コメントに X の文字列が
 * 残っていると誤検知するため、実行されるコードだけを見る。
 */
function stripComments(code: string): string {
  return code
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, " ") // JSX コメント
    .replace(/\/\*[\s\S]*?\*\//g, " ") // ブロックコメント
    .replace(/^[ \t]*\/\/.*$/gm, " "); // 行コメント
}

const code = stripComments(src);
const cardsCode = stripComments(cards);
const progressCode = stripComments(progress);

/** カードごとの目印（title プロパティ）の出現位置。 */
const at = {
  ai: cards.indexOf('title="AI相談"'),
  worksheet: cards.indexOf('title="Worksheet"'),
  myPlan: cards.indexOf('title="My Plan"'),
  documents: cards.indexOf('title="Documents"'),
};

console.log("Test 1: 主要機能は 4 つ。DOM 順は AI相談 → Worksheet → My Plan → Documents");
{
  for (const [key, index] of Object.entries(at)) {
    assert(index > 0, `${key} カードを検出できた（テストの前提）`);
  }
  assert(
    at.ai < at.worksheet && at.worksheet < at.myPlan && at.myPlan < at.documents,
    "DOM 順は AI相談 → Worksheet → My Plan → Documents",
  );
  assert((cards.match(/<FeatureCard\b/g) ?? []).length === 4, "主要機能カードはちょうど 4 枚");
  assert(
    (cards.match(/function FeatureCard\(/g) ?? []).length === 1,
    "4 枚とも同じ 1 つの FeatureCard で描いている（カードごとに作り分けない）",
  );
  assert(src.includes("<PlanHomeFeatureCards"), "ページはカード群を共通コンポーネントで置いている");
  assert((src.match(/<PlanHomeFeatureCards/g) ?? []).length === 1, "カード群を二重に置いていない");
}

console.log("Test 2: PC（lg 以上）は 2×2 で、4 枚すべての高さが揃う");
{
  assert(cards.includes("lg:grid-cols-2"), "lg 以上は 2 列");
  assert(cards.includes("grid-cols-1"), "mobile・tablet は 1 カラム");
  // 上段・下段を含めて揃えるのは auto-rows-fr（行の高さを均一にする）＋ h-full の組み合わせ
  assert(cards.includes("lg:auto-rows-fr"), "lg で全行の高さを均一にしている（上段と下段も揃う）");
  assert(/const CARD =\s*\n?\s*"mk-card[^"]*h-full/.test(cards), "カードは h-full で行の高さいっぱいに伸びる");
  // 固定 px の高さは使わない（文章量が変わっても自然に揃う）。
  // アイコンタイルの h-[64px] は「カードの高さ」ではないので、CARD 定数だけを見る。
  const cardChrome = (cards.match(/const CARD =\s*\n?\s*"([^"]*)"/) ?? [])[1] ?? "";
  assert(cardChrome.length > 0, "CARD 定数を特定できた（テストの前提）");
  assert(!/\bh-\[\d+px\]/.test(cardChrome), "カードに固定の高さ（px）を持たせていない");
  assert(!/\bmin-h-\[/.test(cardChrome), "カードに固定の最小高さを持たせていない");
  assert(cardChrome.includes("h-full"), "高さは親（grid の行）に合わせる");
  // mobile では高さを強制しない（短いカードに空白が溜まる／長いカードが見切れるのを避ける）
  assert(
    !cardsCode.replace(/lg:auto-rows-fr/g, "").includes("auto-rows-fr"),
    "auto-rows-fr は lg 以上にだけ効かせている",
  );
  // 旧レイアウトの名残が無い
  assert(!cardsCode.includes("lg:col-start-"), "明示的な列指定は残っていない");
  assert(!cardsCode.includes("lg:row-span-"), "行をぶち抜く指定は残っていない");
  assert(
    !code.includes("lg:grid-cols-[minmax(0,1.7fr)_minmax(300px,1fr)]"),
    "非対称な 2 カラムは残っていない",
  );
}

console.log("Test 3: 4 枚の骨格（余白・タイトル / 説明文 / CTA の位置）は 1 か所で決めている");
{
  assert((cards.match(/const CARD =/g) ?? []).length === 1, "カードの chrome は定数 1 つ");
  assert(cards.includes("mk-card"), "角丸・枠線・影は共通クラス（.mk-card）");
  assert(/const CARD =\s*\n?\s*"[^"]*\bp-5\b/.test(cards), "内余白は 4 枚共通（mobile p-5）");
  assert(/const CARD =\s*\n?\s*"[^"]*sm:p-6/.test(cards), "内余白は 4 枚共通（sm 以上 p-6）");
  // アイコンタイルの寸法も定数 1 つ（4 枚で同じ大きさ・同じ位置）
  assert((cards.match(/const ICON_TILE =/g) ?? []).length === 1, "アイコンタイルの寸法は定数 1 つ");
  assert(
    (cards.match(/className=\{ICON_TILE\}/g) ?? []).length === 1,
    "アイコンタイルの指定は FeatureCard の 1 か所だけ（4 枚で必ず同じ）",
  );
  assert(
    cards.includes('"fn-icon h-[64px] w-[64px] rounded-[18px] sm:h-[72px] sm:w-[72px]"'),
    "タイル寸法は従来のまま",
  );
  // タイトル・説明文・CTA の指定も 1 か所だけ
  assert((cards.match(/className="mk-card-title"/g) ?? []).length === 1, "タイトルの指定は 1 か所");
  assert(
    (cards.match(/className="mk-text mt-1\.5/g) ?? []).length === 1,
    "説明文の指定は 1 か所（開始位置が揃う）",
  );
  assert((cards.match(/<Link/g) ?? []).length === 1, "CTA の指定は 1 か所");
  // 行の起点を揃える（items-start）。CTA は高さが等しいので self-center で y が揃う
  assert(/const CARD =\s*\n?\s*"[^"]*items-start/.test(cards), "アイコン・タイトル・説明文は上端で揃える");
  assert(cards.includes("sm:self-center"), "CTA は縦中央（4 枚の高さが等しいので y も揃う）");
}

console.log("Test 4: AI相談カードの最終相談日は出さない（データ側は壊していない）");
{
  assert(!cardsCode.includes("最終相談"), "カードに「最終相談」の表示は無い");
  assert(!code.includes("最終相談"), "ページにも残っていない");
  assert(!code.includes("lastChatMessageAt"), "Plan Home は最終相談日を読み込まない");
  // 取得ヘルパーも plan_chat_messages のデータも消していない
  const planChat = readFileSync("lib/planChat.ts", "utf8");
  assert(planChat.includes("loadLastChatMessageAt"), "取得ヘルパーは残っている");
  assert(cards.includes('title="AI相談"'), "AI相談カードそのものは残っている");
  assert(cards.includes('tone="--fn-chat"'), "淡いグリーンのアイコン背景は維持");
  assert(cards.includes("AiConsultIllustration"), "既存のイラストは維持");
  assert(cards.includes('cta="相談を続ける →"'), "相談を続けるボタンは維持");
  assert(cards.includes("primary"), "蛍光ライムの CTA は維持");
}

console.log("Test 5: Worksheet の補助情報 2 つは横並び・強さが違う");
{
  assert(progress.includes("flex flex-wrap items-center"), "2 つを横並びにしている");
  assert(progress.includes("gap-y-1.5"), "横幅が足りなければ自然に折り返す");
  // 回答進捗 = 面つきの落ち着いたチップ
  assert(
    /rounded-full bg-\[var\(--mk-block\)\][^"]*text-\[12px\][^"]*font-medium/.test(progress),
    "回答進捗は既存の落ち着いたチップ表示",
  );
  assert(progress.includes("問に回答済み"), "回答進捗の文言は従来どおり");
  // 候補件数 = 面なしの小さな補助情報（同じ強さにしない）
  assert(progress.includes('className="mk-meta"'), "AI相談からの候補は小さめの補助情報（.mk-meta）");
  assert(
    !/mk-meta[^"]*rounded-full/.test(progress),
    "候補件数にはチップの面を持たせていない（進捗と同じ強さにしない）",
  );
  // 極端に小さい文字にしていない（12px 未満を使わない）
  assert(!/text-\[(9|10|11)px\]/.test(progressCode), "横並びのために文字を極端に小さくしていない");
  // 0 件なら出さない
  assert(progress.includes("candidateCount > 0 &&"), "候補 0 件なら何も出さない");
  // 判定ロジックは不変
  assert(progress.includes("countAnsweredWorksheetQuestions(stored)"), "回答進捗の数え方は不変");
  assert(progress.includes("countWorksheetKarteCandidates(karte, stored)"), "候補件数の数え方は不変");
  assert(progress.includes("if (!progress) return null;"), "件数が決まるまで仮の 0 を出さないのも不変");
  // ページ側の wrapper で見た目を上書きしない（見た目はコンポーネント側に集約）
  assert(!code.includes("[&>p]:rounded-full"), "ページ側のチップ上書き wrapper は残っていない");
}

console.log("Test 6: カードの文言・route");
{
  for (const needle of [
    'title="AI相談"',
    'title="Worksheet"',
    'title="My Plan"',
    'title="Documents"',
    "AIカウンセラーと話しながら、留学への希望や疑問を整理します。",
    "設問に答えながら、留学の目的や希望条件を整理します。",
    "整理した情報をもとに、自分の留学計画を具体化します。",
    "留学準備の資料をまとめ、確認・編集・共有できます。",
    'cta="相談を続ける →"',
    'cta="見直す →"',
    'cta="計画を見る →"',
    'cta="資料を見る →"',
  ]) {
    assert(cards.includes(needle), `「${needle}」がある`);
  }
  for (const href of [
    "href={`/plans/${planId}/chat`}",
    "href={`/plans/${planId}/worksheet`}",
    "href={`/plans/${planId}/my-plan`}",
    "href={`/plans/${planId}/documents`}",
  ]) {
    assert(cards.includes(href), `route ${href.replace("href={`", "").replace("`}", "")} はそのまま`);
  }
  assert((cards.match(/\/documents`\}/g) ?? []).length === 1, "Documents への導線は 1 本だけ");
  // 実装されていない機能を説明文で匂わせない
  for (const forbidden of ["自動で", "AIが作成", "おすすめ", "診断"]) {
    assert(!cardsCode.includes(forbidden), `説明文に「${forbidden}」のような未実装の示唆が無い`);
  }
  // 既存の取得ロジック
  assert(src.includes("summarizeKarteForCard(karte)"), "Karte のサマリー取得はそのまま");
  assert(src.includes("loadPlanKarte(supabase, planId)"), "Karte の読み込みはそのまま");
  assert(src.includes("loadPlanWorksheet(supabase, planId)"), "Worksheet の正本読み込みはそのまま");
  assert(
    !code.includes("loadPlanBlueprint") && !code.includes("plan_blueprint"),
    "Plan Home は blueprint を読まない",
  );
}

console.log("Test 7: About This Plan の情報は失われていない（ヒーローが出している）");
{
  assert(!code.includes("About This Plan"), "About This Plan のセクションは無い");
  assert(src.includes("<PlanTravelHero"), "ヒーローは従来のコンポーネントのまま");
  assert(src.includes("city={summary.city}"), "行き先はヒーローへ渡している");
  assert(src.includes("departureTiming={summary.departureTiming}"), "出発時期はヒーローへ渡している");
  const hero = readFileSync("components/PlanTravelHero.tsx", "utf8");
  assert(hero.includes("toCityChipText(city)"), "ヒーローが行き先の chip を出している");
  assert(hero.includes("toDepartureHeroText(departureTiming)"), "ヒーローが出発時期の chip を出している");
  assert(src.includes('.from("plans")'), "Plan データの取得は従来どおり");
  assert(
    src.includes("destinationCity") && src.includes("getCityGuideDescription(destinationCity)"),
    "都市判定と都市説明も不変",
  );
}

console.log("Test 8: My Plan のアイコンは暫定のまま、タイルは他と同じ");
{
  assert(cards.includes("<CalendarIcon"), "既存の線アイコンを暫定利用している");
  assert(cards.includes("TODO"), "暫定であることをコードに残している");
  assert(cards.includes('tone="--fn-plan"'), "My Plan の機能色（イエロー）をアイコン背景に使う");
  assert(
    (cards.match(/style=\{\{ backgroundColor: `var\(\$\{tone\}\)` \}\}/g) ?? []).length === 1,
    "アイコン背景の指定も 1 か所（4 枚で同じ大きさ・同じ位置）",
  );
}

console.log("Test 9: 白いカード + 機能別カラーはアイコン背景だけ + 主要操作だけ蛍光ライム");
{
  for (const gone of ["CARD_SURFACE", "cardSurface(", "decorSvg", "patternSvg", "svgUrl(", "CARD_TINT"]) {
    assert(!cardsCode.includes(gone), `旧デザインの装飾レイヤー（${gone}）は残っていない`);
  }
  assert(!/linear-gradient\(115deg/.test(cards), "カード全面のパステルグラデーションは残っていない");
  assert(!cardsCode.includes("repeating-linear-gradient"), "方眼・地紋のリピート背景は残っていない");
  assert(!/\$\{CARD\} bg-\[/.test(cards), "カードに地色のベタ塗りクラスを足していない");

  const fnColors = ["--fn-chat", "--fn-worksheet", "--fn-karte", "--fn-plan"];
  for (const token of fnColors) {
    assert(cards.includes(`tone="${token}"`), `${token} はアイコン背景の指定にだけ使う`);
    assert(!new RegExp(`bg-\\[var\\(${token}\\)\\]`).test(cards), `${token} でカードの面を塗っていない`);
  }
  assert((cards.match(/btn-primary/g) ?? []).length === 1, "蛍光ライムの主要ボタンの指定は 1 か所");
  assert((cards.match(/^\s+primary$/gm) ?? []).length === 1, "primary を立てているカードは 1 枚（AI相談）");
  assert(cards.includes("btn-quiet"), "ほかは白地の副次ボタン");
  assert(!cardsCode.includes("bg-[#e0806a]"), "旧コーラルの CTA は残っていない");
  assert(
    !/text-\[#(2b3a55|6b6357|8b857a)\]/.test(cardsCode),
    "旧配色の文字色は残っていない",
  );
  assert(!/z-\[?\d/.test(cards), "装飾のために z-index を足していない");
}

console.log("Test 10: 4 カードの図版は既存の SVG イラスト / 既存アイコン");
{
  for (const webp of ["ai-chat", "worksheet", "documents"]) {
    assert(!cardsCode.includes(`/plan-icons/${webp}.webp`), `既製の 3D アイコン（${webp}.webp）は参照していない`);
  }
  assert(!cards.includes('from "next/image"'), "画像コンポーネントは使っていない");

  const illos: [string, string][] = [
    ["AiConsultIllustration", "#e0806a"],
    ["WorksheetIllustration", "#7f9a6a"],
    ["DocumentsIllustration", "#cf9f4c"],
  ];
  for (const [name, spark] of illos) {
    assert(cards.includes(`<${name} className={CARD_ICON_CLASS} />`), `${name} を共通サイズ枠で表示している`);
    const start = cards.indexOf(`function ${name}`);
    const end = cards.indexOf("\n}\n", start);
    assert(start > 0 && end > start, `${name} を特定できた（テストの前提）`);
    const illo = cards.slice(start, end);

    assert(illo.includes('viewBox="0 0 96 96"'), `${name}: 正方形の viewBox`);
    assert(!/<(Image|img)\b/.test(illo), `${name}: 画像ファイルではなくベクター`);
    assert(illo.includes("aria-hidden"), `${name}: 装飾なので支援技術からは隠す`);
    assert(illo.includes('stroke="#2b3a55"'), `${name}: 輪郭は見出しと同じ navy`);
    assert(!illo.includes("feGaussianBlur"), `${name}: ぼかした下地は外してある`);
    assert(illo.includes("d={SPARKLE_D}"), `${name}: きらめきは共通の形を使う`);
    assert(illo.includes(`fill="${spark}"`), `${name}: きらめきの色はこれまでの系統色のまま`);
    assert(!/<rect[^>]*width="96"[^>]*height="96"/.test(illo), `${name}: 背景は塗らない`);
  }
  assert(
    cards.includes('const CARD_ICON_CLASS = "h-11 w-11 shrink-0 sm:h-[52px] sm:w-[52px]"'),
    "図版のサイズ枠は従来のまま",
  );
}

console.log("Test 11: sidebar / bottom nav は表示名だけ変えた（route・並び・仕組みは不変）");
{
  const nav = readFileSync("components/AppNav.tsx", "utf8");
  assert(!nav.includes("DESKTOP_PLAN_NAV_ORDER"), "PC サイドバー用の並び替えは残っていない");
  assert(!nav.includes("desktopPlanNavItems"), "並び替え関数は残っていない");
  assert(
    nav.includes('{ key: "myPlan", label: "My Plan", href: `/plans/${planId}/my-plan`, icon: MyPlanIcon },'),
    "My Plan の項目定義は元のまま",
  );
  assert(
    nav.includes('{ key: "myKarte", label: "Documents", href: `/plans/${planId}/documents`, icon: DocStackIcon },'),
    "表示名だけ Documents（key / href / icon は不変）",
  );
  assert(nav.includes("export function resolveMyKarteHref("), "内部の関数名は変えていない");
  assert(nav.includes("{planNavItems(planId).map((item) => ("), "PC サイドバーは planNavItems をそのまま使っている");
  assert(nav.includes("planNavItems(planId)\n          .slice(0, 4)"), "mobile bottom nav も従来どおり");
  assert(!/>My Karte</.test(nav), "nav に My Karte の表示は残っていない");
}

console.log("Test 12: 現在地（ステージ表示）は従来のまま");
{
  const ribbon = readFileSync("components/PlanJourneyRibbon.tsx", "utf8");
  const ribbonCode = stripComments(ribbon);
  assert(
    ribbon.includes('const STEPS = ["気持ちを整理", "学校を比べる", "出発準備", "現地で暮らす"]'),
    "4 つのステージとラベルは従来のまま",
  );
  assert(src.includes("<PlanJourneyRibbon currentIndex={journeyIndex} />"), "Plan Home からの渡し方も不変");
  assert(
    src.includes('karte.proposals.presented.some((p) => p.type === "school") ? 1 : 0'),
    "判定ロジックは不変",
  );
  assert(ribbonCode.includes("<CheckIcon />"), "済んだ段階にはチェックが入る");
  assert(ribbonCode.includes("bg-[var(--neon-lime)] ring-2"), "いまの段階は蛍光ライムの丸 + リング");
  assert(ribbonCode.includes("mk-card"), "白いカードの共通クラスを使っている");
}

console.log("Comparison Board: 主要機能カードの下に独立モジュールとして置く");
{
  const idxBack = code.indexOf("<PlanBackLink");
  const idxHero = code.indexOf("<PlanTravelHero");
  const idxCards = code.indexOf("<PlanHomeFeatureCards");
  const idxBoard = code.indexOf("<ComparisonBoard");
  const idxFooter = code.indexOf("<DeletePlanButton");

  assert(idxBoard > 0, "Plan Home に Comparison Board がある");
  assert((code.match(/<ComparisonBoard/g) ?? []).length === 1, "1 つだけ（重複して置かない）");
  assert(idxBack >= 0 && idxHero > idxBack, "「マイページに戻る」→ ヒーローの順は従来どおり");
  assert(idxCards > idxHero, "ヒーローの次が主要機能カード");
  assert(idxBoard > idxCards, "Comparison Board は主要機能 4 枚の後ろ");
  assert(idxFooter > idxBoard, "Comparison Board は下部コンテンツの前");
  assert(
    /<div className="mt-6">\s*<ComparisonBoard/.test(code),
    "本文幅いっぱいの独立したブロックとして置いている",
  );
  assert(
    code.includes("planId={typedPlan.id}") && code.includes("conditionSlots={conditionSlots}"),
    "Comparison Board への渡し方は不変（現在の Plan ID を動的に使う）",
  );
  assert(
    code.includes("buildKarteConditionSlots(karte, worksheetState)"),
    "コピー元の条件スロットは既存の pure な変換層から作る",
  );
  assert(
    !/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i.test(src + cards),
    "特定の Plan ID をハードコードしていない",
  );
}

console.log("PLAN OUTLINE: Plan Home には無く、My Plan 側の既存動作に触れていない");
{
  assert(!src.includes("MyPlanOutline"), "Plan Home は PLAN OUTLINE を持たない（従来どおり）");
  const myPlan = readFileSync("components/MyPlan.tsx", "utf8");
  const outline = readFileSync("components/MyPlanOutline.tsx", "utf8");
  assert(myPlan.includes("<MyPlanOutline"), "PLAN OUTLINE は My Plan にあるまま");
  assert(!myPlan.includes("ComparisonBoard"), "My Plan に比較ボードを持ち込んでいない");
  assert(!outline.includes("ComparisonBoard"), "PLAN OUTLINE は比較ボードを知らない");
  for (const [needle, label] of [
    ["ACTIVE_OFFSET", "スクロール位置に応じたアクティブ判定"],
    ["CLICK_LOCK_MS", "クリック直後の選択固定"],
    ["myplan-", "各項目へのアンカー移動"],
    ["requestAnimationFrame", "scroll / resize での再計算"],
  ] as const) {
    assert(outline.includes(needle), `PLAN OUTLINE の既存動作（${label}）が残っている`);
  }
  assert(outline.includes("--neon-lime"), "PLAN OUTLINE の蛍光ライムのアクセントも不変");
}

console.log("");
console.log(`passed: ${pass} / failed: ${fail}`);
if (fail > 0) process.exit(1);

/**
 * 試験的な画面構成の再設計（Plan Home / My Plan / Documents）の確認スクリプト。
 * DB・Anthropic・ネットワークへは一切接続しない（ソースと pure な変換層だけを見る）。
 *
 *   npx tsx scripts/test-plan-workspace-restructure.ts
 *
 * ここで固定したいこと:
 *   1. 役割分担  … Plan Home = 拠点 / My Plan = 情報の集約と編集 / Documents = 資料
 *   2. 移動であって複製ではない（希望・条件と School Comparison は 1 か所にだけある）
 *   3. 既存 URL・内部データモデル・Karte 関連 API・保存方式を変えていない
 *   4. migration も新しい環境変数も増やしていない（DB に触れない試験実装）
 *   5. 見せかけの編集 UI を作っていない（read-only は read-only と分かる形で出す）
 *   6. PLAN OUTLINE は新しいセクションを自動で拾い、既存の挙動を保つ
 */

import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { MY_PLAN_SECTIONS } from "@/lib/myPlanView";
import { CONDITION_SLOT_ORDER } from "@/lib/karteConditionSlots";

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

function read(path: string): string {
  return readFileSync(path, "utf8");
}

/** 「していないこと」の検査は、説明コメントを除いた実際に動くコードだけを見る。 */
function stripComments(src: string): string {
  return src
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, "")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "");
}

const planHome = read("app/plans/[planId]/page.tsx");
/** 主要機能カードは共通コンポーネントへ切り出してある。 */
const featureCards = read("components/PlanHomeFeatureCards.tsx");
const myPlanPage = read("app/plans/[planId]/my-plan/page.tsx");
const myPlan = read("components/MyPlan.tsx");
const myPlanView = read("lib/myPlanView.ts");
const outline = read("components/MyPlanOutline.tsx");
const documents = read("app/plans/[planId]/documents/page.tsx");
const nav = read("components/AppNav.tsx");
const conditionsSection = read("components/MyKarteConditionsSection.tsx");
const schoolsSection = read("components/MyKarteSchoolsSection.tsx");

const planHomeCode = stripComments(planHome);
const myPlanCode = stripComments(myPlan);
const documentsCode = stripComments(documents);

console.log("Test 1: Plan Home は 4 つの主要機能の拠点になっている");
{
  for (const title of ["AI相談", "Worksheet", "My Plan", "Documents"]) {
    assert(featureCards.includes(`title="${title}"`), `主要機能カード「${title}」がある`);
  }
  assert(!planHomeCode.includes("About This Plan"), "About This Plan は My Plan カードに置き換わった");
  assert(!planHomeCode.includes(">My Karte<"), "My Karte カードは Documents カードになった");
  assert(planHome.includes("<PlanHomeFeatureCards"), "カード群は共通コンポーネントで置いている");
  assert(featureCards.includes("lg:grid-cols-2"), "PC は 2×2");
  assert(featureCards.includes("grid-cols-1"), "スマートフォンは 1 カラム");
  assert(featureCards.includes("lg:auto-rows-fr"), "PC では 4 枚の高さが揃う");
  assert(planHome.includes("<ComparisonBoard"), "Comparison Board は Plan Home に残っている");
  // 旧 About This Plan が持っていた情報はヒーローが出す（情報を失わない）
  assert(planHome.includes("city={summary.city}"), "行き先はヒーローへ渡している");
  assert(planHome.includes("departureTiming={summary.departureTiming}"), "出発時期はヒーローへ渡している");
  assert(planHome.includes('.from("plans")'), "Plan データそのものは消していない");
}

console.log("Test 2: My Plan のセクション構成（既存セクションは順序も id も変えていない）");
{
  const ids = MY_PLAN_SECTIONS.map((s) => s.id);
  assert(ids.length === 9, `セクションは 9 つ（実際: ${ids.length}）`);
  assert(
    JSON.stringify(ids) ===
      JSON.stringify([
        "goals",
        "conditions",
        "destination",
        "accommodation",
        "school",
        "work",
        "things",
        "milestones",
        "timeline",
      ]),
    "Conditions が Goals の次に入り、それ以外の並びは従来どおり",
  );
  // 既存セクションの英語名・アンカー id は変えていない（既存リンクが壊れない）
  const enNames = Object.fromEntries(MY_PLAN_SECTIONS.map((s) => [s.id, s.enName]));
  for (const [id, enName] of [
    ["goals", "Goals"],
    ["destination", "Destination"],
    ["accommodation", "Accommodation"],
    ["school", "School & English"],
    ["work", "Work"],
    ["things", "Things to Do"],
    ["milestones", "Visa & Milestones"],
    ["timeline", "Timeline"],
  ] as const) {
    assert(enNames[id] === enName, `${id} の英語名は「${enName}」のまま`);
  }
  assert(enNames.conditions === "Conditions", "新しいセクションの英語名は Conditions");
  assert(
    myPlan.includes('new Set<MyPlanSectionId>(["conditions", "school", "timeline"])'),
    "Conditions は本文幅いっぱい（グリッドなので 2 列ぶん使う）",
  );
  assert(myPlanView.includes('| "conditions"'), "型にも追加されている");
}

console.log("Test 3: Conditions セクションは既存コンポーネントをそのまま置いた read-only");
{
  assert(myPlan.includes("<MyKarteConditionsSection planId={planId} slots={extras.conditionSlots} />"),
    "My Karte の Study Plan グリッドをそのまま使っている");
  assert(
    myPlanPage.includes("buildKarteConditionSlots(karte, worksheetState)"),
    "値は既存の pure な変換層から作る（新しい保存先を作らない）",
  );
  assert(
    myPlanPage.includes("loadPlanWorksheet(supabase, planId)"),
    "Worksheet の回答は既存のローダーで読む",
  );
  assert(CONDITION_SLOT_ORDER.length === 10, "条件スロットは 10 項目のまま");
  // read-only であること: 条件のための書き込み経路を作っていない
  // read-only であること。展開・縮小の button は「表示を切り替えるだけ」で、
  // 値を書き換える入力 UI（input / textarea / 保存ボタン）は 1 つも無い。
  const condCode = stripComments(conditionsSection);
  assert(
    !/onChange|onSubmit|<input|<textarea|<select/.test(condCode),
    "条件グリッドは入力 UI を持たない（編集できるように見せかけない）",
  );
  assert(
    !/保存|編集する|登録|更新する/.test(condCode),
    "保存・編集のボタン文言も置いていない",
  );
  assert(
    (condCode.match(/<button/g) ?? []).length === 1 && condCode.includes("setExpanded"),
    "button は展開・縮小の 1 つだけ（表示の切り替えのみ）",
  );
  assert(
    !condCode.includes("patchBlueprintSection") && !condCode.includes("supabase"),
    "ここから保存処理を呼んでいない",
  );
  assert(
    !myPlanCode.includes("conditions") || !/patchBlueprintSection\(\s*["']conditions/.test(myPlanCode),
    "conditions を blueprint のセクションとして書き込んでいない",
  );
  // サーバー側の allowlist に conditions は無い（= migration が必要になる変更をしていない）
  const rpc = read("supabase/migrations/20260909_plan_blueprint_accommodations_patch.sql");
  assert(!rpc.includes("'conditions'"), "RPC のセクション allowlist に conditions を足していない");
  const client = read("lib/planBlueprintClient.ts");
  assert(
    !/BlueprintSectionKey[\s\S]{0,400}"conditions"/.test(client),
    "client 側の section key にも conditions を足していない",
  );
}

console.log("Test 4: School Comparison は My Plan の学校セクションへ移動した");
{
  assert(
    myPlan.includes("<MyKarteSchoolsSection planId={planId} schools={schoolCandidates} />"),
    "候補校の一覧は既存コンポーネントのまま",
  );
  // 承認済みデザインの要素がそのまま残っている
  for (const [needle, label] of [
    ['eyebrow="Schools"', "SCHOOLS の小さなセクションラベル"],
    ['title="School Comparison"', "School Comparison のタイトル"],
    ['description="候補にあがっている学校"', "説明文"],
    ["bg-[var(--neon-lime)]", "蛍光ライムの候補校数表示（見出し側）"],
    ['linkLabel="学校を比較する →"', "「学校を比較する」の導線"],
    ["divide-y divide-[#f0f1ee]", "行ごとの区切り線"],
    ["{index + 1}", "各候補校の番号"],
    ["school.city ?? ", "右側の都市名チップ"],
    ["mk-card overflow-hidden", "白背景の学校一覧"],
  ] as const) {
    const where = needle === "bg-[var(--neon-lime)]" ? read("components/MyKarteSectionHeader.tsx") : schoolsSection;
    assert(where.includes(needle), `${label} は従来のまま`);
  }
  assert(schoolsSection.includes("AI相談で学校を提案してもらうと"), "候補校が無いときの空状態も従来のまま");
  // 候補校と決定済みの学校を混同しない
  assert(
    myPlan.includes("このプランで考えている学校"),
    "保存した（検討中 / 決定済み）学校のブロックは別に残っている",
  );
  assert(myPlan.includes("<EditableSchools"), "学校の状態（検討中 / 第一候補 / 決定）の編集はそのまま");
  assert(
    myPlanCode.includes("schoolCandidates") && myPlanCode.includes("savedSchools"),
    "候補校と保存済みの学校を別のデータとして扱っている",
  );
  // 同じ遷移先のボタンを二重に置かない
  assert(
    !myPlanCode.includes("School Comparison を見る"),
    "カード末尾の重複した導線は外した（見出しの「学校を比較する →」に一本化）",
  );
  assert(
    (myPlanCode.match(/documents\/school-comparison/g) ?? []).length === 0,
    "My Plan 本体は遷移先を直接持たない（セクションコンポーネントが持つ）",
  );
}

console.log("Test 5: Documents は資料だけになった（名称変更のみ・URL は不変）");
{
  assert(documents.includes('title: "Documents"'), "ページタイトルは Documents");
  assert(read("components/DocumentsWorkspaceHeader.tsx").includes(">Documents</h1>"), "見出しも Documents");
  assert(!documentsCode.includes("<MyKarteConditionsSection"), "希望・条件は Documents に無い");
  assert(!documentsCode.includes("<MyKarteSchoolsSection"), "School Comparison は Documents に無い");
  // My Note は「他の資料と同じカード」になった（大きな Bento はやめた）。機能は残っている。
  assert(!documentsCode.includes("<MyKarteNoteSection"), "My Note の大きな Bento は Documents に無い");
  assert(documentsCode.includes('key: "my_note"'), "My Note のカードは残っている");
  assert(documentsCode.includes("ROLE_ROUTE_SLUG.my_note"), "My Note 詳細への導線も残っている");
  assert(read("app/plans/[planId]/documents/my-note/page.tsx").length > 0, "My Note の詳細画面は残っている");
  assert(read("components/MyKarteNoteSection.tsx").length > 0, "Bento コンポーネント自体も消していない");
  assert(documentsCode.includes("ROLE_ROUTE_SLUG.study_plan"), "資料としての Study Plan は残っている");
  assert(documentsCode.includes("ROLE_ROUTE_SLUG.parent_explanation"), "親向け説明資料は残っている");
  assert(documentsCode.includes("documents/consultation-sheet"), "Consultation Sheet は残っている");
  assert(documentsCode.includes("otherRows"), "その他の資料の一覧も残っている");

  // URL は 1 つも変わっていない
  for (const route of [
    "app/plans/[planId]/documents/page.tsx",
    "app/plans/[planId]/documents/my-note/page.tsx",
    "app/plans/[planId]/documents/study-plan/page.tsx",
    "app/plans/[planId]/documents/school-comparison/page.tsx",
    "app/plans/[planId]/documents/parent-explanation/page.tsx",
    "app/plans/[planId]/documents/consultation-sheet/page.tsx",
  ]) {
    assert(read(route).length > 0, `${route} は従来の場所にある（URL を変えていない）`);
  }

  // 内部の Karte データモデル・API は触っていない
  assert(read("lib/karte.ts").length > 0 && read("app/api/karte/route.ts").length > 0, "Karte のモデルと API は残っている");
  // 資料一覧は資料の実在と更新日だけを読む。Karte は My Note / Study Plan の詳細画面が読む。
  assert(
    read("app/plans/[planId]/documents/my-note/page.tsx").includes("loadPlanKarte(supabase, planId)"),
    "Karte の読み込み方も従来どおり（詳細画面側）",
  );
}

console.log("Test 6: ユーザー向けの名称だけを Documents にそろえた（内部名は据え置き）");
{
  // 画面に出る文字列として My Karte が残っていない
  const userFacing = [
    "app/plans/[planId]/page.tsx",
    "app/plans/[planId]/documents/page.tsx",
    "components/DocumentsWorkspaceHeader.tsx",
    "components/AppNav.tsx",
    "components/DocumentDetailHeader.tsx",
    "lib/planDelete.ts",
    "lib/worksheetQuestions.ts",
  ];
  for (const file of userFacing) {
    const code = stripComments(read(file));
    assert(!code.includes("My Karte"), `${file} の表示文字列に My Karte は残っていない`);
  }
  // 内部名（key / 関数名 / DB）はそのまま
  assert(nav.includes('key: "myKarte"'), "nav の内部 key は myKarte のまま");
  assert(nav.includes("export function resolveMyKarteHref("), "内部の関数名は変えていない");
  assert(nav.includes('label: "Documents"'), "表示名だけ Documents");
  assert(nav.includes("`/plans/${planId}/documents`"), "遷移先も従来どおり");
}

console.log("Test 7: PLAN OUTLINE は新セクションを自動で拾い、既存の挙動を保つ");
{
  assert(
    myPlan.includes("MY_PLAN_SECTIONS.map((s) => ({ id: s.id, enName: s.enName }))"),
    "PLAN OUTLINE の項目はセクション定義から自動で作る（手で足さない）",
  );
  assert(myPlan.includes("<MyPlanOutline"), "PLAN OUTLINE はそのまま");
  for (const [needle, label] of [
    ["lg:sticky lg:top-8", "sticky 表示"],
    ["MyPlanOutline", "アウトライン本体"],
  ] as const) {
    assert(myPlan.includes(needle), `${label} は従来どおり`);
  }
  for (const [needle, label] of [
    ["ACTIVE_OFFSET", "スクロール位置に応じたアクティブ表示"],
    ["CLICK_LOCK_MS", "クリック直後の選択固定"],
    ["`#myplan-${s.id}`", "各セクションへの移動"],
    ["requestAnimationFrame", "scroll / resize での再計算"],
    ["--neon-lime", "蛍光ライムのアクセント"],
  ] as const) {
    assert(outline.includes(needle), `PLAN OUTLINE の既存動作（${label}）が残っている`);
  }
  assert(myPlan.includes('id={`myplan-${id}`}'), "アンカー id の作り方は従来どおり");
  assert(myPlan.includes("<MonthlyTimelineSection"), "既存タイムラインへの導線も残る");
}

console.log("Test 8: 既存のタイムライン・編集機能・保存方式に触れていない");
{
  for (const [needle, label] of [
    ["function MonthScaleTimeline", "月スケールのタイムライン"],
    ["packActivityLanes(timedPhases)", "lane packing のロジック"],
    ["<EditableTimeline", "Timeline の編集"],
    ["<EditablePlanItems", "項目の追加・削除"],
    ["<EditableDestination", "行き先の編集"],
    ["<EditableAccommodation", "滞在先の編集"],
    ["<EditablePlanDuration", "留学期間の編集"],
  ] as const) {
    assert(myPlan.includes(needle), `${label} はそのまま`);
  }
  // 保存は従来どおり plan_blueprint の section patch RPC のみ
  const client = read("lib/planBlueprintClient.ts");
  assert(client.includes('supabase.rpc("update_plan_blueprint_section"'), "保存方式は従来の RPC のまま");
  assert(
    client.includes('"planSettings"') &&
      client.includes('"goals"') &&
      client.includes('"schools"'),
    "書き込めるセクションの一覧は従来どおり",
  );
  // Comparison Board の保存キー・構造は無関係（触っていない）
  const storage = read("lib/comparisonBoardStorage.ts");
  assert(storage.includes('const STORAGE_KEY = "ryugaku-comparison-board"'), "比較ボードの保存キーは不変");
  assert(storage.includes("const STORAGE_VERSION = 1"), "比較ボードのデータ版も不変");
}

console.log("Test 9: DB に触れない試験実装（migration も環境変数も増やしていない）");
{
  const migrations = execFileSync("git", ["diff", "--name-only", "HEAD", "--", "supabase/"], {
    encoding: "utf8",
  }).trim();
  assert(migrations.length === 0, `supabase/ に変更が無い（実際: "${migrations}"）`);
  const untracked = execFileSync("git", ["ls-files", "--others", "--exclude-standard", "supabase/"], {
    encoding: "utf8",
  }).trim();
  assert(untracked.length === 0, "新しい migration ファイルも追加していない");

  // 今回触ったファイルに新しい環境変数の参照が無い
  const changed = execFileSync("git", ["diff", "--name-only", "HEAD"], { encoding: "utf8" })
    .split("\n")
    .filter((f) => f.endsWith(".ts") || f.endsWith(".tsx"));
  for (const file of changed) {
    const added = execFileSync("git", ["diff", "-U0", "HEAD", "--", file], { encoding: "utf8" })
      .split("\n")
      .filter((l) => l.startsWith("+") && !l.startsWith("+++"));
    assert(
      !added.some((l) => l.includes("process.env")),
      `${file} に新しい環境変数の参照を足していない`,
    );
  }
}

console.log("Test 10: 特定 Plan のハードコードをしていない / 所有者確認は従来どおり");
{
  const uuid = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
  for (const [file, src] of [
    ["Plan Home", planHome],
    ["My Plan page", myPlanPage],
    ["MyPlan", myPlan],
    ["Documents", documents],
    ["DocumentsSections", read("components/DocumentsSections.tsx")],
    ["PlanHomeFeatureCards", featureCards],
  ] as const) {
    assert(!uuid.test(src), `${file} に Plan の UUID を書いていない`);
  }
  for (const [file, src] of [
    ["My Plan page", myPlanPage],
    ["Documents", documents],
    ["Plan Home", planHome],
  ] as const) {
    assert(src.includes('.eq("user_id", user.id)'), `${file} の所有者確認はそのまま`);
    assert(src.includes('redirect("/login")'), `${file} の未ログイン時のリダイレクトもそのまま`);
    assert(src.includes("notFound()"), `${file} は他人の Plan を notFound にする`);
  }
}

console.log("Test 11: 画面表示時に AI を呼ばない / 架空の値を作らない");
{
  for (const [file, src] of [
    ["My Plan page", stripComments(myPlanPage)],
    ["MyPlan", myPlanCode],
    ["Documents", documentsCode],
    ["Plan Home", planHomeCode],
  ] as const) {
    for (const forbidden of ["anthropic", "Anthropic", "/api/chat", "/api/proposal"]) {
      assert(!src.includes(forbidden), `${file} は ${forbidden} を呼ばない`);
    }
  }
  // 値が無いときの文言は固定（AI に書かせない）
  assert(conditionsSection.includes("CONDITION_SLOT_UNKNOWN_TEXT"), "未整理は固定文言");
  assert(conditionsSection.includes("CONDITION_SLOT_UNDECIDED_TEXT"), "未定は固定文言");
  assert(
    documents.includes("const createdCount = primaryCreated.filter(Boolean).length"),
    "資料の件数は実データを数えているだけ",
  );
}

console.log("");
console.log(`passed: ${pass} / failed: ${fail}`);
if (fail > 0) process.exit(1);

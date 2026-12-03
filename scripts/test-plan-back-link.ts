/**
 * 「戻る」導線（PlanBackLink）の統一の回帰テスト。
 *
 *   npx tsx scripts/test-plan-back-link.ts
 *
 * 固定したいこと:
 *   1. 戻る導線の見た目・余白・タップ領域は共通コンポーネント 1 箇所だけで決める
 *   2. 対象画面は全部そのコンポーネントを使う（生の <Link> で書き直さない）
 *   3. 遷移先は今回の変更前と同じ（Worksheet 詳細 → 一覧、資料詳細 → My Karte をそのまま維持）
 *   4. planId は動的（特定の Plan をハードコードしない）
 *   5. 共通仕様（14px / medium / ダークグレー / 背景なし / 枠線なし / 下線なし / 44px タップ領域）
 *   6. 蛍光ライムなどの強いアクセントカラーを使わない（補助ナビとして控えめに）
 *   7. 1 画面に戻る導線が重複しない
 *   8. AI相談はヘッダー内のまま（チャット表示領域を削らない）
 *   9. 変更禁止領域（サイドナビ・Worksheet 回答欄・自動保存など）に触れていない
 *
 * ソースを読んで検査する静的テスト（描画・DB アクセスはしない）。
 * 実ブラウザでの位置・左端揃え・余白・タップ領域は別途 CDP で確認している。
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

/** コメント（JSX コメント・ブロック・行）を外す。説明文に検査が引っかからないようにする。 */
function stripComments(code: string): string {
  return code
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, " ")
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/^[ \t]*\/\/.*$/gm, " ");
}

const read = (p: string) => readFileSync(p, "utf8");

const COMPONENT = "components/PlanBackLink.tsx";
const component = read(COMPONENT);
const componentCode = stripComments(component);

/** 戻る導線を持つ画面と、変えてはいけない遷移先。 */
const SCREENS = [
  {
    label: "Plan Home",
    file: "app/plans/[planId]/page.tsx",
    href: 'href="/mypage"',
    label_: 'label="マイページに戻る"',
  },
  {
    label: "Worksheet 一覧",
    file: "app/plans/[planId]/worksheet/page.tsx",
    href: "href={`/plans/${planId}`}",
    label_: null,
  },
  {
    label: "Worksheet 詳細",
    file: "app/plans/[planId]/worksheet/[sectionId]/page.tsx",
    href: "href={`/plans/${planId}/worksheet`}",
    label_: 'label="テーマから整理するに戻る"',
  },
  {
    label: "My Karte",
    file: "app/plans/[planId]/documents/page.tsx",
    href: "href={`/plans/${planId}`}",
    label_: null,
  },
  {
    label: "My Plan",
    file: "components/MyPlan.tsx",
    href: "href={`/plans/${planId}`}",
    label_: null,
  },
  {
    // 入口（School Comparison の一覧）が My Plan へ移ったので、戻り先もそこに合わせる。
    // URL（/plans/[planId]/documents/school-comparison）は既存リンクのため変えていない。
    label: "資料詳細 / 学校比較",
    file: "app/plans/[planId]/documents/school-comparison/page.tsx",
    href: "href={`/plans/${planId}/my-plan`}",
    label_: 'label="My Plan へ戻る"',
  },
] as const;

/**
 * 資料詳細 4 画面は、ページごとに PlanBackLink を書くのをやめ、共通の
 * DocumentDetailShell → DocumentDetailHeader 経由で戻る導線を持つようになった。
 * 遷移先・文言は従来どおり（/plans/[planId]/documents ＋「Documents へ戻る」）。
 */
const SHELL_SCREENS = [
  ["資料詳細 / My Note", "app/plans/[planId]/documents/my-note/page.tsx"],
  ["資料詳細 / 相談シート", "app/plans/[planId]/documents/consultation-sheet/page.tsx"],
  ["資料詳細 / 学習計画", "app/plans/[planId]/documents/study-plan/page.tsx"],
  ["資料詳細 / 家族への説明", "app/plans/[planId]/documents/parent-explanation/page.tsx"],
] as const;

console.log("Test 1: 見た目・余白・タップ領域は共通コンポーネントだけが決める");
{
  assert(
    componentCode.includes("text-sm"),
    "文字サイズは 14px（text-sm）",
  );
  assert(componentCode.includes("font-medium"), "フォントウェイトは medium");
  assert(
    componentCode.includes("text-[var(--mk-sub)]"),
    "文字色は既存トークンのダークグレー（--mk-sub）",
  );
  assert(
    componentCode.includes("hover:text-[var(--mk-ink)]"),
    "ホバーは色だけ（--mk-ink へ）の控えめな変化",
  );
  assert(
    !/\bbg-(?!transparent)/.test(componentCode.replace(/hover:bg-[^\s"`]+/g, " ")),
    "背景色は付けない",
  );
  assert(!/\bborder(-[a-z0-9[\]#/.-]+)?\b/.test(componentCode), "枠線は付けない");
  assert(!componentCode.includes("underline"), "下線は付けない");
  assert(componentCode.includes("min-h-[44px]"), "テキスト版のタップ領域は 44px 以上");
  assert(componentCode.includes("h-11 w-11"), "アイコン版のタップ領域は 44x44");
  assert(
    componentCode.includes("mb-5"),
    "下の見出しとの余白（20px）もコンポーネント側で持つ",
  );
  assert(
    componentCode.includes("-mx-2") && componentCode.includes("px-2"),
    "左右の負 margin ＋ padding で、タップ領域を広げつつ文字の左端は本文に揃える",
  );
  assert(
    componentCode.includes("focus-visible:ring-2"),
    "キーボード操作のフォーカスリングがある",
  );
  assert(
    componentCode.includes('d="M19 12H5"') && componentCode.includes('d="M12 19l-7-7 7-7"'),
    "左向き矢印アイコンを持つ（画面ごとに「←」を書き分けない）",
  );
  assert(
    componentCode.includes('aria-hidden="true"'),
    "アイコンは装飾として読み上げから外す",
  );
  assert(
    componentCode.includes("aria-label={label}"),
    "アイコンのみの変種は aria-label で文言を持つ",
  );
  assert(
    componentCode.includes('export const PLAN_BACK_LINK_LABEL = "Plan Homeに戻る"'),
    "既定の文言は「Plan Homeに戻る」",
  );
}

console.log("Test 2: 強いアクセントカラー・主要 CTA 扱いをしない");
{
  for (const token of ["neon-lime", "btn-primary", "bg-[#d8fb57]", "D8FB57", "d8fb57"]) {
    assert(!componentCode.includes(token), `蛍光ライム / 主ボタンの要素を使わない（${token}）`);
  }
  assert(!componentCode.includes("rounded-full px"), "ピル型のボタンにしない");
}

console.log("Test 3: 対象画面が共通コンポーネントを使っている");
{
  for (const screen of SCREENS) {
    const code = stripComments(read(screen.file));
    assert(
      code.includes("<PlanBackLink"),
      `${screen.label}（${screen.file}）は PlanBackLink を使う`,
    );
    assert(
      code.includes('from "@/components/PlanBackLink"'),
      `${screen.label} は共通コンポーネントを import している`,
    );
  }
  const chat = stripComments(read("components/Chat.tsx"));
  assert(chat.includes("<PlanBackIconLink"), "AI相談はアイコン版の共通コンポーネントを使う");
  assert(
    chat.includes('import { PlanBackIconLink } from "@/components/PlanBackLink"'),
    "AI相談も共通コンポーネントから import している",
  );
  const detailHeader = stripComments(read("components/DocumentDetailHeader.tsx"));
  assert(detailHeader.includes("<PlanBackLink"), "共通の DocumentDetailHeader も同じコンポーネントを使う");
  // 資料詳細はシェル経由。ページ側で個別に戻る導線を書かない（ズレようがない形にする）。
  const shell = stripComments(read("components/DocumentDetailShell.tsx"));
  assert(shell.includes("<DocumentDetailHeader"), "DocumentDetailShell がヘッダーごと戻る導線を持つ");
  for (const [label, file] of SHELL_SCREENS) {
    const code = stripComments(read(file));
    assert(code.includes("<DocumentDetailShell"), `${label} は共通シェルを使う`);
    assert(
      code.includes('from "@/components/DocumentDetailShell"'),
      `${label} は共通シェルを import している`,
    );
    assert(
      !code.includes("<PlanBackLink"),
      `${label} はページ側で戻る導線を書いていない（シェルに一本化）`,
    );
  }
}

console.log("Test 4: 遷移先・文言を変えていない（ナビゲーションの階層はそのまま）");
{
  for (const screen of SCREENS) {
    const code = stripComments(read(screen.file));
    const usage = code.slice(code.indexOf("<PlanBackLink"));
    const tag = usage.slice(0, usage.indexOf("/>") + 2);
    assert(tag.includes(screen.href), `${screen.label} の遷移先は ${screen.href}`);
    if (screen.label_ === null) {
      assert(!tag.includes("label="), `${screen.label} は既定の「Plan Homeに戻る」`);
    } else {
      assert(tag.includes(screen.label_), `${screen.label} の文言は ${screen.label_}`);
    }
  }
  const chat = stripComments(read("components/Chat.tsx"));
  assert(
    chat.includes("<PlanBackIconLink href={`/plans/${planId}`} />"),
    "AI相談の遷移先は Plan Home のまま",
  );
  assert(
    stripComments(read("components/DocumentDetailHeader.tsx")).includes(
      '<PlanBackLink href={`/plans/${planId}/documents`} label="Documents へ戻る" />',
    ),
    "DocumentDetailHeader の遷移先・文言は従来どおり（資料詳細 4 画面はここを通る）",
  );
}

console.log("Test 5: planId を動的に使う（特定 Plan のハードコードをしない）");
{
  const uuid = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
  assert(!uuid.test(component), "共通コンポーネントに Plan の UUID を書かない");
  assert(
    !componentCode.includes("/plans/") || componentCode.includes("href は必須"),
    "コンポーネント内で遷移先 URL を組み立てない（href は呼び出し側から受け取る）",
  );
  for (const screen of SCREENS) {
    const code = stripComments(read(screen.file));
    const usage = code.slice(code.indexOf("<PlanBackLink"));
    const tag = usage.slice(0, usage.indexOf("/>") + 2);
    assert(!uuid.test(tag), `${screen.label} の戻る導線に Plan の UUID が無い`);
  }
}

console.log("Test 6: 戻る導線の重複・書き分けが残っていない");
{
  for (const screen of SCREENS) {
    const code = stripComments(read(screen.file));
    assert(
      !/<Link[\s\S]{0,400}?(Plan Homeに戻る|マイページに戻る|My Karte へ戻る|テーマから整理するに戻る)/.test(
        code,
      ),
      `${screen.label} に生の <Link> の戻る導線が残っていない`,
    );
  }
  // My Plan は空状態と通常時の 2 か所。どちらも共通コンポーネント。
  const myPlan = stripComments(read("components/MyPlan.tsx"));
  assert(
    (myPlan.match(/<PlanBackLink/g) ?? []).length === 2,
    "My Plan は空状態と通常時の 2 か所とも共通コンポーネント",
  );
  for (const screen of SCREENS) {
    if (screen.file === "components/MyPlan.tsx") continue;
    const code = stripComments(read(screen.file));
    assert(
      (code.match(/<PlanBackLink/g) ?? []).length === 1,
      `${screen.label} の戻る導線は 1 つだけ（重複しない）`,
    );
  }
  assert(
    (stripComments(read("components/Chat.tsx")).match(/<PlanBackIconLink/g) ?? []).length === 1,
    "AI相談の戻る導線も 1 つだけ",
  );
}

console.log("Test 7: 余白をページ側で決め直していない");
{
  // 旧実装では戻る導線の直後に mt-3 / mt-4 / mt-6 を各ページが持っていた。
  for (const [file, label] of [
    ["app/plans/[planId]/page.tsx", "Plan Home"],
    ["app/plans/[planId]/worksheet/page.tsx", "Worksheet 一覧"],
    ["app/plans/[planId]/worksheet/[sectionId]/page.tsx", "Worksheet 詳細"],
    ["app/plans/[planId]/documents/page.tsx", "My Karte"],
    ["components/MyPlan.tsx", "My Plan"],
  ] as const) {
    const code = stripComments(read(file));
    const after = code.slice(code.indexOf("<PlanBackLink"));
    const next = after.slice(after.indexOf("/>") + 2, after.indexOf("/>") + 120);
    assert(
      !/className="mt-\d/.test(next),
      `${label} は戻る導線の直後で余白を足し直していない`,
    );
  }
}

console.log("Test 8: AI相談はヘッダー内のまま（チャット表示領域を削らない）");
{
  const chat = stripComments(read("components/Chat.tsx"));
  const headerStart = chat.indexOf("<header");
  const headerEnd = chat.indexOf("</header>");
  const header = chat.slice(headerStart, headerEnd);
  assert(headerStart !== -1 && header.includes("<PlanBackIconLink"), "戻る導線はヘッダーの中にある");
  assert(
    !chat.includes("<PlanBackLink"),
    "本文側に文字つきの戻る導線を足していない（会話の高さを減らさない）",
  );
  assert(
    componentCode.includes("-my-1") && componentCode.includes("h-11 w-11"),
    "44px のタップ領域は負 margin で吸収し、薄いヘッダーの高さを変えない",
  );
  assert(
    stripComments(read("app/plans/[planId]/chat/page.tsx")).includes("h-dvh") ||
      chat.includes("h-full min-h-0 flex-col"),
    "チャットの高さの組み方（flex で残りを埋める）を変えていない",
  );
}

console.log("Test 9: 変更禁止の領域に触れていない");
{
  for (const [file, label] of [
    ["components/AppNav.tsx", "サイドナビゲーション"],
    ["components/WorksheetSectionList.tsx", "Worksheet 一覧のカード"],
    ["lib/worksheetQuestions.ts", "質問内容・並び順"],
    ["lib/worksheetStorage.ts", "回答データの保存"],
    ["lib/planCover.ts", "都市判定ロジック"],
    ["lib/planHeroImage.ts", "Plan Home のヒーロー画像"],
  ] as const) {
    assert(
      !read(file).includes("PlanBackLink"),
      `${label}（${file}）には手を入れていない`,
    );
  }
  assert(
    read("components/Worksheet.tsx").includes("ANSWER_FIELD_MAX_HEIGHT"),
    "Worksheet 回答欄の自動拡張・展開縮小はそのまま残っている",
  );
}

console.log("");
console.log(`passed: ${pass} / failed: ${fail}`);
if (fail > 0) process.exit(1);

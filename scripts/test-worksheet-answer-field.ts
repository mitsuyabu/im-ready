/**
 * Worksheet の freeText 回答欄（自動拡張 ＋ 展開/縮小）の回帰テスト。
 *
 *   npx tsx scripts/test-worksheet-answer-field.ts
 *
 * 固定したいこと:
 *   1. 最小高さは従来どおり rows={4}（未回答・短い回答の見た目を変えない）
 *   2. 高さは文字数ではなく実際の描画内容の高さ（scrollHeight）で決める
 *   3. 通常時の最大高さは 240px。最小高さを下回らせない
 *   4. 「回答欄を広げる」は全文が最大高さに収まらないときだけ出す
 *   5. 展開時は全文が見える高さにし、内部スクロールを消す
 *   6. 展開状態は回答欄ごとに独立（共有 state・localStorage・DB に出さない）
 *   7. 回答内容・自動保存・Karte 同期・完了判定に触れない
 *   8. アクセシビリティ（type="button" / aria-expanded / aria-controls）
 *   9. 共通コンポーネント 1 つだけ（画面ごとに重複実装しない）
 *
 * ソースを読んで検査する（描画・DB アクセスはしない）。
 * 実ブラウザでの高さ・overflow・ボタン表示は別途 CDP で確認している。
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

function stripComments(code: string): string {
  return code
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, " ")
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/^[ \t]*\/\/.*$/gm, " ");
}

const raw = readFileSync("components/Worksheet.tsx", "utf8");
const code = stripComments(raw);
const detailRaw = readFileSync("components/WorksheetSectionDetail.tsx", "utf8");

/** FreeTextAnswerField の本体だけを取り出す（次の export 宣言まで）。 */
const fieldStart = code.indexOf("function FreeTextAnswerField(");
const field = fieldStart >= 0 ? code.slice(fieldStart, code.indexOf("export function QuestionCard", fieldStart)) : "";

console.log("Test 1: 最小高さは従来どおり rows={4}");
{
  assert(fieldStart >= 0, "FreeTextAnswerField が存在する");
  assert(/rows=\{4\}/.test(field), "textarea の rows は 4 のまま");
  assert(
    /const minHeight = el\.offsetHeight/.test(field),
    "最小高さは rows={4} の自然高さ（height:auto 時の offsetHeight）から取る",
  );
  assert(
    /Math\.max\(needed, minHeight\)/.test(field),
    "必要な高さが最小高さを下回っても minHeight まで戻す",
  );
  assert(
    /el\.style\.height = "auto"/.test(field),
    "測る前に height を auto に戻す（文章を削ったときに縮められるように）",
  );
  // 既存の見た目（余白・角丸・背景・枠線・文字サイズ）を維持
  for (const cls of [
    "rounded-xl",
    "border-[0.5px]",
    "border-worksheet-border",
    "bg-worksheet-surface",
    "px-3",
    "py-2",
    "text-base",
    "leading-relaxed",
    "text-worksheet-primary",
  ]) {
    assert(code.includes(cls), `回答欄の既存クラス ${cls} を維持している`);
  }
}

console.log("");
console.log("Test 2: 高さは文字数ではなく描画内容の高さで決める");
{
  assert(/el\.scrollHeight/.test(field), "scrollHeight を基準にしている");
  assert(
    !/value\.length|\.length \* |charCount|文字数で/.test(field),
    "文字数で高さを決めていない",
  );
  assert(
    /el\.offsetHeight - el\.clientHeight/.test(field),
    "border 分を足して box-sizing: border-box に合わせている",
  );
  assert(
    /useIsomorphicLayoutEffect\(\(\) => \{\s*resize\(\);/.test(field),
    "値の変化のたびに同期的に測り直す（途中の高さを描画しない）",
  );
  assert(/\}, \[resize, value\]\);/.test(field), "value の変化で再計算する（保存済み回答の読み込みを含む）");
  assert(
    /window\.addEventListener\("resize", onResize\)/.test(field) &&
      /window\.removeEventListener\("resize", onResize\)/.test(field),
    "画面幅の変更で再計算し、後片付けもする",
  );
}

console.log("");
console.log("Test 3: 通常時の最大高さは 240px");
{
  assert(/const ANSWER_FIELD_MAX_HEIGHT = 240;/.test(code), "通常時の最大高さは 240px");
  assert(
    /const cap = Math\.max\(ANSWER_FIELD_MAX_HEIGHT, minHeight\)/.test(field),
    "最大高さが最小高さを下回らないようにしている",
  );
  assert(
    /Math\.min\(Math\.max\(needed, minHeight\), cap\)/.test(field),
    "通常時は最小高さ〜最大高さの間に収める",
  );
}

console.log("");
console.log("Test 4: 展開ボタンの表示条件");
{
  assert(/const overflows = needed > cap/.test(field), "全文の高さが最大高さを超えたときだけ true");
  assert(
    /actionRef\.current\.style\.display = overflows \? "flex" : "none"/.test(field),
    "超えたときだけボタンを表示する",
  );
  assert(
    /style=\{\{ display: "none" \}\}/.test(field),
    "既定は非表示（短い回答・未回答では出さない）",
  );
  assert(
    /el\.style\.overflowY = expanded \|\| !overflows \? "hidden" : "auto"/.test(field),
    "通常時の長文は回答欄内をスクロールして読める",
  );
}

console.log("");
console.log("Test 5: 展開・縮小の挙動");
{
  assert(
    /expanded\s*\?\s*Math\.max\(needed, minHeight\)/.test(field),
    "展開時は全文が見える高さにする",
  );
  assert(/回答欄を縮める/.test(code) && /回答欄を広げる/.test(code), "ラベルを展開状態で出し分ける");
  assert(
    /\{expanded \? "回答欄を縮める" : "回答欄を広げる"\}/.test(field),
    "展開中は「回答欄を縮める」になる",
  );
  assert(/rotate-180/.test(field), "シェブロンの向きを反転する");
  assert(/<ChevronDownIcon/.test(field), "既存の共通シェブロンアイコンを使う");
  assert(
    /anchorTopRef\.current = wrapperRef\.current\?\.getBoundingClientRect\(\)\.top/.test(field),
    "切替前に回答欄の位置を控える",
  );
  assert(
    /window\.scrollBy\(0, delta\)/.test(field),
    "縮小でスクロール位置が飛んだら元に戻す",
  );
  assert(
    /setExpanded\(\(prev\) => !prev\)/.test(field),
    "展開状態はクリックでのみ切り替わる",
  );
}

console.log("");
console.log("Test 5b: 展開中に短くしたら展開状態そのものを解除する");
{
  // 展開中に文章を削って最大高さに収まったら expanded を false に戻す。
  // 残したままだと、次に長文を書いたときに通常時の最大高さで止まらず一気に広がってしまう。
  assert(
    /if \(expanded && !overflows\) setExpanded\(false\);/.test(field),
    "全文が最大高さに収まったら展開状態を解除する",
  );
  // 解除は測定結果（overflows）に基づくこと。文字数や固定値で判断しない。
  const resizeBody = field.slice(field.indexOf("const resize = useCallback"), field.indexOf("}, [expanded]);"));
  assert(
    /const overflows = needed > cap/.test(resizeBody) &&
      /if \(expanded && !overflows\) setExpanded\(false\);/.test(resizeBody),
    "解除の判断は実測の overflows を使う（文字数ではない）",
  );
  // 解除後は通常時の計算に戻るので、再び長文を入れても最大高さで止まる
  assert(
    /Math\.min\(Math\.max\(needed, minHeight\), cap\)/.test(resizeBody),
    "展開解除後の再入力は通常時の最大高さで止まる",
  );
  assert(
    /\}, \[resize, value\]\);/.test(field),
    "value が変わるたびに解除判定が走る（外部からの値の差し替えを含む）",
  );
}

console.log("");
console.log("Test 6: 回答欄ごとに独立していて、保存もしない");
{
  assert(/const \[expanded, setExpanded\] = useState\(false\)/.test(field), "展開状態はコンポーネント内の local state");
  assert(
    !/localStorage|sessionStorage|supabase|fetch\(/.test(field),
    "展開状態を localStorage・DB・API に出さない",
  );
  assert(
    !/expandedIds|Record<string, boolean>/.test(field),
    "回答欄をまたぐ共有 state を持たない",
  );
  assert(/const textareaId = useId\(\)/.test(field), "回答欄ごとに固有の id を持つ");
  // 質問リストの key が安定していること（不要な再マウントを起こさない）
  assert(
    /\{category\.questions\.map\(\(q, i\) => \(\s*<QuestionCard\s*key=\{q\.id\}/.test(code),
    "質問カードの key は q.id（並び順ではない）",
  );
  assert(
    /<div key=\{q\.id\}/.test(stripComments(detailRaw)),
    "テーマ詳細側の key も q.id",
  );
}

console.log("");
console.log("Test 7: 回答内容・自動保存・既存機能に触れない");
{
  assert(
    /value=\{value\}/.test(field) && /onChange=\{\(e\) => onChange\(e\.target\.value\)\}/.test(field),
    "value / onChange は従来どおりそのまま流すだけ",
  );
  assert(
    !/setTimeout|setInterval|debounce/.test(field),
    "入力の保存タイミングを変える仕掛けを足していない",
  );
  assert(
    !/onChange\(/.test(field.replace("onChange={(e) => onChange(e.target.value)}", "")),
    "展開・縮小では onChange（＝保存）を呼ばない",
  );
  assert(
    !/\.value =|setSelectionRange|\.focus\(\)/.test(field),
    "値・カーソル位置・フォーカスを横取りしない（IME 入力を壊さない）",
  );
  // 回答欄は freeText だけ。選択式・短文の入力欄は変更しない
  assert(
    (code.match(/<FreeTextAnswerField/g) ?? []).length === 1,
    "FreeTextAnswerField を使うのは freeText の回答欄 1 か所だけ",
  );
  assert(
    /question\.kind === "freeText" &&[\s\S]{0,400}<FreeTextAnswerField/.test(code),
    "freeText の回答欄にだけ適用している",
  );
  assert(
    /<FreeTextSupplementBody/.test(code) && !/FreeTextSupplementBody[\s\S]{0,300}<FreeTextAnswerField/.test(code),
    "選択式の補足入力欄（1行 input）は変更していない",
  );
}

console.log("");
console.log("Test 8: アクセシビリティ");
{
  const button = field.slice(field.indexOf("<button"), field.indexOf("</button>"));
  assert(/type="button"/.test(button), 'type="button"（フォーム送信を起こさない）');
  assert(/aria-expanded=\{expanded\}/.test(button), "aria-expanded を状態に連動させる");
  assert(/aria-controls=\{textareaId\}/.test(button), "aria-controls で回答欄を指す");
  assert(/id=\{textareaId\}/.test(field), "textarea に対応する id がある");
  assert(/focus-visible:outline/.test(button), "キーボード操作時に focus リングが出る");
  assert(/min-h-\[44px\]/.test(button), "スマートフォンでも十分なタップ領域がある");
  assert(!/neon-lime|neon-yellow|neon-blue/.test(button), "蛍光アクセントカラーを使っていない");
  assert(
    /text-worksheet-secondary/.test(button) && /hover:text-worksheet-primary/.test(button),
    "ダークグレー基調＋ホバーで控えめに濃くなる",
  );
  assert(
    !/\bbg-[a-z]/.test(button) && !/\bborder(-|\b)/.test(button),
    "背景色・枠線を持たないテキストボタン",
  );
  assert(/justify-end/.test(field), "回答欄の右下に置く");
}

console.log("");
console.log("Test 9: 共通コンポーネントは 1 つだけ（重複実装しない）");
{
  assert(
    (raw.match(/function FreeTextAnswerField/g) ?? []).length === 1,
    "FreeTextAnswerField の定義は 1 つだけ",
  );
  assert(
    !/<textarea/.test(stripComments(detailRaw)),
    "テーマ詳細に独自の textarea を作っていない（共通の QuestionCard を使う）",
  );
  assert(
    /\[&_textarea\]:/.test(detailRaw),
    "テーマ詳細の見た目の上書きは既存の [&_textarea]: のまま",
  );
  // 変更禁止対象に触れていないこと
  for (const [file, label] of [
    ["components/WorksheetSectionList.tsx", "Worksheet一覧"],
    ["lib/worksheetSectionTheme.ts", "カテゴリーのテーマカラー"],
    ["lib/worksheetQuestions.ts", "質問内容・並び順"],
    ["lib/worksheetStorage.ts", "回答データの保存"],
  ] as const) {
    assert(
      !readFileSync(file, "utf8").includes("ANSWER_FIELD_MAX_HEIGHT") &&
        !readFileSync(file, "utf8").includes("FreeTextAnswerField"),
      `${label}（${file}）には手を入れていない`,
    );
  }
}

console.log("");
console.log(`passed: ${pass} / failed: ${fail}`);
if (fail > 0) process.exit(1);

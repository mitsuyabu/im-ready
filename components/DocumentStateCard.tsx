/**
 * 資料詳細ページの「読み込めなかった」「表示できなかった」を出す共通カード。
 *
 * 以前は資料ごとに rounded-2xl ＋ border-[#e5dfd6] / #e9e3d8 ＋ text-[#172033] /
 * #625f59 / #817b71 を直書きしていたため、同じ意味の表示が資料ごとに違って見えていた。
 * 角丸・枠線・影・内余白は共通カード（.mk-card / .mk-pad-lg）、文字は .mk-card-title /
 * .mk-sub-text に揃える。
 *
 * 文言は呼び出し側から渡す（原因を断定しない既存の文言をそのまま使う）。
 * hooks を持たない純粋な表示コンポーネント。
 */
export default function DocumentStateCard({
  title,
  description,
}: {
  title: string;
  /** 補足。無ければ出さない。 */
  description?: string;
}) {
  return (
    <div className="mk-card mk-pad-lg mt-8">
      <p className="mk-card-title">{title}</p>
      {description && <p className="mk-sub-text mt-2">{description}</p>}
    </div>
  );
}

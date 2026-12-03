import type { ReactNode } from "react";
import MobileBrandHeader from "@/components/MobileBrandHeader";
import DocumentDetailHeader from "@/components/DocumentDetailHeader";

/**
 * 資料詳細ページ（My Note / Study Plan / 親向け説明資料 / Consultation Sheet /
 * School Comparison）の外枠。
 *
 * **ページの地・最大幅・左右の余白・上下の余白・mobile ヘッダー・戻る導線・
 * タイトルまわりを 1 か所で決める**ためのコンポーネント。以前は資料ごとに
 *   - 地が bg-worksheet-surface（他画面は --mk-canvas）
 *   - 最大幅が max-w-4xl / 5xl / 6xl とばらばら
 *   - 罫線の色が #e5dfd6 / #e9e3d8 と資料ごとに違う
 *   - mobile ヘッダーが BrandLogo（他画面は MobileBrandHeader）
 * だったため、同じサービスの画面に見えなくなっていた。ここに集約して揃える。
 *
 * 最大幅は長文を読み返す前提で max-w-5xl（Documents 一覧の max-w-6xl より少し狭い）。
 * 4 つの資料すべてで同じ値を使う。
 *
 * 本文（children）の中身・AI 生成結果・既存の生成／編集／共有機能には一切触れない。
 */
export default function DocumentDetailShell({
  planId,
  planTitle,
  role,
  title,
  description,
  lastUpdatedText = null,
  children,
}: {
  planId: string;
  planTitle: string;
  role: string;
  title: string;
  description: string;
  lastUpdatedText?: string | null;
  children: ReactNode;
}) {
  return (
    <div className="min-h-dvh bg-[var(--mk-canvas)]">
      {/* lg 以上では AppNav の左 sidebar に同じロゴがあるため mobile のみ。
          Plan Home / Documents 一覧と同じ MobileBrandHeader を使う。 */}
      <header className="border-b border-black/[0.06] bg-[var(--mk-canvas)] px-4 py-3 sm:px-6 lg:hidden">
        <MobileBrandHeader />
      </header>

      <div className="mx-auto max-w-5xl px-4 pt-8 pb-16 sm:px-6 sm:pt-10 sm:pb-20 lg:pt-10">
        <DocumentDetailHeader
          planId={planId}
          planTitle={planTitle}
          role={role}
          title={title}
          description={description}
          lastUpdatedText={lastUpdatedText}
        />
        {children}
      </div>
    </div>
  );
}

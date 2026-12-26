import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "@fontsource-variable/noto-sans-kr";
import "./globals.css";
import Net from "@/components/Net";
import { genrank, REPO, SITE, STANDARD } from "@/lib/site";

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: "쏙: 아기에게 건네기 전에 폰 위에 올려 보세요", template: "%s | 쏙" },
  description: "장난감 부품을 휴대폰 화면의 흰 원에 올려 아기가 삼킬 수 있는 크기인지 봅니다. 원은 완구 안전시험 원통과 같은 지름 31.7mm입니다.",
};
export const viewport: Viewport = { themeColor: "#ffffff" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>
        <header className="top"><Link className="wordmark" href="/">쏙</Link><span className="std-chip"><i aria-hidden="true" />31.7mm 원통 기준</span></header>
        <Net />
        <main>{children}</main>
        <footer>
          <p>출처: <a href={genrank.home}>GenRank.com</a>. 답변 수는 이 서비스가 센 값이며 GenRank.com의 순위나 제품의 안전 평가가 아닙니다.</p>
          <p>원의 크기는 <a href={STANDARD}>국가기술표준원 완구 안전기준</a>의 작은 부품 실린더(31.7mm)와 작은 공 시험판(44.5mm)을 따랐습니다. 화면으로 어림하는 도구라 정식 시험을 대신하지 못합니다.</p>
          <p><a href={REPO}>GitHub에서 코드 보기</a></p>
        </footer>
      </body>
    </html>
  );
}

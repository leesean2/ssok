import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";

const font = (p: string) => readFile(path.join(/*turbopackIgnore: true*/ process.cwd(), "node_modules", p));
const fonts = Promise.all([
  font("pretendard/dist/public/static/Pretendard-Bold.otf"),
  font("pretendard/dist/public/static/Pretendard-SemiBold.otf"),
]).then(([bold, sans]) => [
  { name: "Head", data: bold, weight: 400 as const }, { name: "Sans", data: sans, weight: 400 as const },
]);
export const size = { width: 1200, height: 630 };

/** 공유 그림: 왼쪽은 문장, 오른쪽은 재는 원 */
export async function card(title: string, sub: string) {
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", background: "#f8f7ff", color: "#050505", padding: "56px 64px", fontFamily: "Sans" }}>
      <div style={{ flex: 1, height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", paddingRight: 48 }}>
        <div style={{ fontFamily: "Head", fontSize: 56 }}>쏙</div>
        <div style={{ fontFamily: "Head", fontSize: title.length > 22 ? 52 : 60, lineHeight: 1.3, wordBreak: "keep-all" }}>{title}</div>
        <div style={{ fontSize: 30, lineHeight: 1.5, wordBreak: "keep-all" }}>{sub}</div>
      </div>
      <div style={{ width: 400, height: 400, borderRadius: 200, background: "#ffffff", border: "4px solid #050505", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ width: 250, height: 250, borderRadius: 125, background: "#ffcb00", border: "4px solid #050505" }} />
      </div>
    </div>,
    { ...size, fonts: await fonts, headers: { "Cache-Control": "public, max-age=3600, s-maxage=86400" } },
  );
}

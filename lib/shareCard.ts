"use client";
import type { Outcome } from "@/lib/judge";

const FONT = `"Noto Sans KR Variable", "Pretendard", -apple-system, BlinkMacSystemFont, sans-serif`;

const wrapText = (ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines = 3): string[] => {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (ctx.measureText(next).width <= maxWidth) {
      line = next;
    } else {
      if (line) lines.push(line);
      line = w;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (line) lines.push(line);
  const usedWords = lines.join(" ").split(/\s+/).length;
  if (usedWords < words.length && lines.length) {
    let last = lines[lines.length - 1];
    while (last.length > 1 && ctx.measureText(`${last}…`).width > maxWidth) last = last.slice(0, -1);
    lines[lines.length - 1] = `${last}…`;
  }
  return lines;
};

const roundRect = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
};

const toBlob = (canvas: HTMLCanvasElement): Promise<Blob | null> =>
  new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), "image/png"));

const ensureFont = async () => {
  try {
    await document.fonts?.ready;
  } catch {
    // ignore
  }
};

export async function renderResultCard(opts: {
  label: string;
  outcome: Outcome;
  summary: string;
  aiFact?: string;
  month36Label?: string;
  weekText: string;
  siteHost: string;
}): Promise<Blob | null> {
  if (typeof document === "undefined") return null;
  await ensureFont();
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1080;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const isDanger = opts.outcome === "in" || opts.outcome === "ball";
  const isLong = opts.outcome === "long";
  const bg = isDanger ? "#111111" : isLong ? "#fffbeb" : "#ecfdf5";
  const fg = isDanger ? "#f8f8f6" : "#111111";
  const muted = isDanger ? "#b8b8b2" : isLong ? "#78350f" : "#065f46";
  const accent = isDanger ? "#ffcb00" : isLong ? "#d97706" : "#0f766e";
  const pillBg = isDanger ? "#222220" : "#ffffff";
  const pillBorder = isDanger ? "#3a3a35" : isLong ? "#fcd34d" : "#a7f3d0";

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1080, 1080);

  // Header
  ctx.fillStyle = fg;
  ctx.font = `800 62px ${FONT}`;
  ctx.fillText("쏙", 84, 130);

  // Standard pill
  const pillText = opts.outcome === "ball" ? "44.5mm 공 시험판 기준" : "31.7mm 원통 기준";
  ctx.font = `700 28px ${FONT}`;
  const pillW = ctx.measureText(pillText).width + 72;
  roundRect(ctx, 1080 - 84 - pillW, 82, pillW, 60, 30);
  ctx.fillStyle = pillBg;
  ctx.fill();
  ctx.strokeStyle = pillBorder;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(1080 - 84 - pillW + 30, 112, 9, 0, Math.PI * 2);
  ctx.fillStyle = accent;
  ctx.fill();

  ctx.fillStyle = fg;
  ctx.fillText(pillText, 1080 - 84 - pillW + 50, 122);

  // Center illustration
  const cx = 540;
  const cy = 370;
  ctx.beginPath();
  ctx.arc(cx, cy, 148, 0, Math.PI * 2);
  ctx.fillStyle = isDanger ? "#1b1b19" : "#ffffff";
  ctx.fill();
  ctx.strokeStyle = isDanger ? "#ffcb00" : accent;
  ctx.lineWidth = isDanger ? 8 : 5;
  if (opts.outcome === "out") ctx.setLineDash([14, 12]);
  ctx.stroke();
  ctx.setLineDash([]);

  // Dimension ticks
  ctx.strokeStyle = muted;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(cx - 178, cy);
  ctx.lineTo(cx - 156, cy);
  ctx.moveTo(cx + 156, cy);
  ctx.lineTo(cx + 178, cy);
  ctx.moveTo(cx, cy - 178);
  ctx.lineTo(cx, cy - 156);
  ctx.moveTo(cx, cy + 156);
  ctx.lineTo(cx, cy + 178);
  ctx.stroke();

  if (isDanger) {
    ctx.beginPath();
    ctx.arc(cx, cy, 96, 0, Math.PI * 2);
    ctx.fillStyle = "#ffcb00";
    ctx.fill();
    ctx.fillStyle = "#111111";
    ctx.font = `800 56px ${FONT}`;
    ctx.textAlign = "center";
    ctx.fillText("쏙", cx, cy + 20);
  } else if (isLong) {
    roundRect(ctx, cx - 34, cy - 190, 68, 380, 18);
    ctx.fillStyle = "#f59e0b";
    ctx.fill();
    ctx.strokeStyle = "#111111";
    ctx.lineWidth = 4;
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(cx, cy, 166, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(15, 118, 110, 0.14)";
    ctx.fill();
    ctx.strokeStyle = "#0f766e";
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.fillStyle = "#0f766e";
    ctx.font = `800 44px ${FONT}`;
    ctx.textAlign = "center";
    ctx.fillText("통과 불가", cx, cy + 16);
  }
  ctx.textAlign = "left";

  // Toy label & verdict
  const word = isDanger ? "쏙 — 삼킬 수 있는 크기" : isLong ? "끝이 남아요" : "안 들어가요";
  ctx.fillStyle = muted;
  ctx.font = `700 34px ${FONT}`;
  ctx.fillText(opts.label.slice(0, 22), 84, 622);

  ctx.fillStyle = isDanger ? "#ffcb00" : fg;
  ctx.font = `800 66px ${FONT}`;
  ctx.fillText(word, 84, 704);

  // Summary
  ctx.fillStyle = fg;
  ctx.font = `500 32px ${FONT}`;
  const summaryLines = wrapText(ctx, opts.summary, 912, 2);
  summaryLines.forEach((l, i) => ctx.fillText(l, 84, 770 + i * 48));

  // Optional 36-month / AI fact pill box
  const boxLines: string[] = [];
  if (opts.month36Label && isDanger) boxLines.push(`보관 권장: ${opts.month36Label} (36개월)까지`);
  if (opts.aiFact) boxLines.push(opts.aiFact);
  if (boxLines.length) {
    const boxY = 858;
    roundRect(ctx, 84, boxY, 912, boxLines.length > 1 ? 106 : 64, 18);
    ctx.fillStyle = isDanger ? "#1f1f1c" : "#ffffff";
    ctx.fill();
    ctx.strokeStyle = isDanger ? "#35352f" : pillBorder;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = isDanger ? "#ffcb00" : accent;
    ctx.font = `700 26px ${FONT}`;
    boxLines.forEach((l, i) => {
      const clipped = l.length > 44 ? `${l.slice(0, 43)}…` : l;
      ctx.fillText(clipped, 112, boxY + 41 + i * 38);
    });
  }

  // Footer
  ctx.fillStyle = muted;
  ctx.font = `500 24px ${FONT}`;
  ctx.fillText(`국가기술표준원 완구 안전기준 · GenRank.com (${opts.weekText})`, 84, 1020);
  ctx.textAlign = "right";
  ctx.fillStyle = fg;
  ctx.font = `700 24px ${FONT}`;
  ctx.fillText(opts.siteHost, 996, 1020);
  ctx.textAlign = "left";

  return toBlob(canvas);
}

export async function renderQuizCard(opts: {
  score: number;
  total: number;
  items: { name: string; ok: boolean; danger: boolean }[];
  zeroStandardText: string;
  siteHost: string;
}): Promise<Blob | null> {
  if (typeof document === "undefined") return null;
  await ensureFont();
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1080;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = "#111111";
  ctx.fillRect(0, 0, 1080, 1080);

  // Header
  ctx.fillStyle = "#f8f8f6";
  ctx.font = `800 58px ${FONT}`;
  ctx.fillText("쏙", 84, 126);

  ctx.fillStyle = "#ffcb00";
  ctx.font = `700 30px ${FONT}`;
  ctx.textAlign = "right";
  ctx.fillText("아기 삼킴 감각 테스트", 996, 118);
  ctx.textAlign = "left";

  // Big score
  ctx.fillStyle = "#f8f8f6";
  ctx.font = `700 44px ${FONT}`;
  ctx.fillText(`${opts.total}개 중`, 84, 240);
  ctx.fillStyle = "#ffcb00";
  ctx.font = `800 128px ${FONT}`;
  ctx.fillText(`${opts.score}개`, 84, 376);
  ctx.fillStyle = "#f8f8f6";
  ctx.font = `700 50px ${FONT}`;
  ctx.fillText("맞혔습니다", 316, 368);

  // Items grid
  const startY = 446;
  const rowH = 68;
  opts.items.slice(0, 6).forEach((item, idx) => {
    const y = startY + idx * rowH;
    roundRect(ctx, 84, y, 912, 56, 14);
    ctx.fillStyle = item.ok ? "#1c1c19" : "#272315";
    ctx.fill();
    ctx.strokeStyle = item.ok ? "#31312c" : "#ffcb00";
    ctx.lineWidth = item.ok ? 1.5 : 2;
    ctx.stroke();

    ctx.fillStyle = item.ok ? "#34d399" : "#ffcb00";
    ctx.font = `800 30px ${FONT}`;
    ctx.fillText(item.ok ? "○" : "✕", 112, y + 38);

    ctx.fillStyle = "#f8f8f6";
    ctx.font = `700 29px ${FONT}`;
    ctx.fillText(item.name, 166, y + 38);

    ctx.fillStyle = item.danger ? "#ffcb00" : "#b8b8b2";
    ctx.font = `600 25px ${FONT}`;
    ctx.textAlign = "right";
    ctx.fillText(item.danger ? "삼킬 크기" : "원통보다 큼", 968, y + 37);
    ctx.textAlign = "left";
  });

  // Punchline box
  roundRect(ctx, 84, 882, 912, 86, 18);
  ctx.fillStyle = "#ffcb00";
  ctx.fill();
  ctx.fillStyle = "#111111";
  ctx.font = `800 29px ${FONT}`;
  const lines = wrapText(ctx, opts.zeroStandardText, 850, 2);
  lines.forEach((l, i) => ctx.fillText(l, 114, lines.length === 1 ? 935 : 920 + i * 34));

  // Footer
  ctx.fillStyle = "#b8b8b2";
  ctx.font = `500 24px ${FONT}`;
  ctx.fillText("국가기술표준원 31.7mm / 44.5mm 기준 · GenRank.com", 84, 1024);
  ctx.textAlign = "right";
  ctx.fillStyle = "#f8f8f6";
  ctx.font = `700 24px ${FONT}`;
  ctx.fillText(opts.siteHost, 996, 1024);
  ctx.textAlign = "left";

  return toBlob(canvas);
}

export async function shareOrDownloadCard(opts: {
  blob: Blob | null;
  filename: string;
  text: string;
  url: string;
}): Promise<string> {
  const { blob, filename, text, url } = opts;
  if (blob && typeof File !== "undefined") {
    const file = new File([blob], filename, { type: "image/png" });
    if (navigator.share && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], text, url });
        return "";
      } catch (e) {
        if ((e as Error).name === "AbortError") return "";
      }
    }
  }
  if (navigator.share) {
    try {
      await navigator.share({ text, url });
      return "";
    } catch (e) {
      if ((e as Error).name === "AbortError") return "";
    }
  }
  let downloaded = false;
  if (blob) {
    const a = document.createElement("a");
    const href = URL.createObjectURL(blob);
    a.href = href;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(href), 1500);
    downloaded = true;
  }
  try {
    await navigator.clipboard.writeText(`${text} ${url}`);
    return downloaded ? "공유 카드 이미지를 저장하고 글을 복사했습니다." : "보낼 글을 복사했습니다.";
  } catch {
    return downloaded ? "공유 카드 이미지를 저장했습니다." : "보내지 못했습니다. 화면을 찍어 보내 주세요.";
  }
}

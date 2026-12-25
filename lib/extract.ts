// AI 답변 한 편에서 삼킴이나 작은 부품을 말한 문장을 찾는다.
// "질식"만 있는 문장은 대개 잠자리나 비닐 이야기라 세지 않는다.
const RISK = /삼키|삼킬|삼킴|삼켜|삼킨|목에 걸|작은 (부품|부속)/;
const LENGTH = /\d+(?:[.,]\d+)?\s*(?:cm|mm|㎝|㎜|센티|밀리)/i;

export type Found = { risk: string | null; size: string | null };

const clean = (s: string) => s
  .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1") // 링크는 글자만
  .replace(/\[\d+(?:,\s*\d+)*\]/g, "")
  .replace(/[*#>|`]+/g, "").replace(/\s+/g, " ").replace(/^[\s\-•:\d.]+/, "").trim();

/** 문장 가운데 소수점(3.2cm)에서 끊기지 않도록 문장부호 뒤에 공백이 있을 때만 나눈다. */
export function extract(text: string): Found {
  const hits = text.split(/\n+|(?<=[.!?])\s+/).filter((s) => RISK.test(s)).map(clean).filter(Boolean);
  const size = hits.find((s) => LENGTH.test(s)) ?? null;
  const risk = size ?? hits[0] ?? null;
  const cut = (s: string | null) => s && (s.length > 140 ? `${s.slice(0, 139)}…` : s);
  return { risk: cut(risk), size: cut(size) };
}

// AI 답변 한 편에서 삼킴이나 작은 부품을 말한 문장을 찾는다.
// "질식"만 있는 문장은 대개 잠자리나 비닐 이야기라 세지 않는다. "입에 넣어도 안전한 소재"는 재질 이야기라 세지 않는다.
// 2026년 11월 29일~12월 20일 주의 답 360편을 읽고 정한 낱말이다.
const RISK = new RegExp([
  "삼키|삼킬|삼킴|삼켜|삼킨|목에 걸",
  "(작은|소형) (부품|부속|조각|부분|장식|자석)|작은 소품이|단추",
  "입에 넣지 않|입에 넣는 (아이는 피|시기라면 큰)",
  "떨어질 수 있는 부품|부품이 떨어|눈이나 코가 자수|조각 크기[^.]*확인",
].join("|"));
// 낱말은 들었지만 조심하라는 말이 아닌 문장. 제품 자랑과 정리 요령이 특정 AI에만 몰려 있어 빼지 않으면 그 AI가 더 많이 경고한 것처럼 보인다.
// shortcut: 읽은 360편에서 나온 꼴만 뺀다. 새 주의 답에서 다른 꼴이 보이면 더한다.
const NOT_RISK = /삼킬 (위험이 없어|위험이 없는 큼직한|수 없는 구성)|분실 방지|보관 바구니|단추 대신 [^.]*되어 있어|단추나 [^.]*적고 말랑/;
// 36개월 이상 제품이라고 알린 문장. "36개월까지 쓴다"는 뜻이 다르고, 링크 제목은 답의 말이 아니다.
const AGE = /연령[^.]{0,12}36\s*개월(?!까지)|36\s*개월\s*이상[^.]*(대상|표시|안내)/;
// 건전지 칸이 잘 잠기는지 보라는 문장. 앞 문장에서 건전지를 말하고 "나사 잠금"만 적기도 해서 같은 줄에서 찾는다.
const CELL = /건전지|배터리/, LOCK = /나사|덮개|뚜껑|잠금/;
const LENGTH = /\d+(?:[.,]\d+)?\s*(?:cm|mm|㎝|㎜|센티|밀리)/i;

export type Found = { risk: string | null; size: string | null; age: string | null; lock: string | null };

const clean = (s: string) => s
  .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1") // 링크는 글자만
  .replace(/\[\d+(?:,\s*\d+)*\]/g, "")
  .replace(/[*#>|`]+/g, "").replace(/\s+/g, " ").replace(/^(?:[\s\-•:]+|\d+[.)]\s+)+/, "").trim();

/** 문장 가운데 소수점(3.2cm)에서 끊기지 않도록 문장부호 뒤에 공백이 있을 때만 나눈다. */
export function extract(text: string): Found {
  const hits = text.split(/\n+|(?<=[.!?])\s+/).filter((s) => RISK.test(s) && !NOT_RISK.test(s)).map(clean).filter(Boolean);
  const size = hits.find((s) => LENGTH.test(s)) ?? null;
  const risk = size ?? hits[0] ?? null;
  const cut = (s: string | null) => s && (s.length > 140 ? `${s.slice(0, 139)}…` : s);
  const age = text.split(/\n+|(?<=[.!?])\s+/).filter((s) => AGE.test(s) && !s.includes("](")).map(clean).find((s) => !s.includes("|")) ?? null;
  const lock = text.split(/\n+/).filter((l) => CELL.test(l)).flatMap((l) => l.split(/(?<=[.!?])\s+/)).filter((s) => LOCK.test(s) && !s.includes("](")).map(clean)[0] ?? null;
  return { risk: cut(risk), size: cut(size), age: cut(age), lock: cut(lock) };
}

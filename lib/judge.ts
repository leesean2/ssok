// 국가기술표준원 완구 안전기준(부속서 6 제2부)의 치수. 단위는 mm.
export const HOLE = 31.7; // 그림 2-19 작은 부품 실린더의 안지름
export const DEEP = 57.1; // 같은 실린더의 가장 깊은 곳
export const SHALLOW = 25.4; // 같은 실린더의 가장 얕은 곳
export const BALL = 44.5; // 그림 2-22 시험판 C의 구멍. 공은 이 구멍으로 본다.
export const CARD = 53.98; // 신용카드 짧은 변(ISO/IEC 7810 ID-1)

/** in: 실린더에 들어갈 수 있음, long: 폭은 들어가나 끝이 남음, ball: 작은 공, out: 들어가지 않음 */
export type Outcome = "in" | "long" | "ball" | "out";

/**
 * 폭은 가장 좁게 놓았을 때 원 안에 드는 크기, length는 가장 긴 쪽.
 * shortcut: 바닥이 비스듬해 25.4~57.1mm 사이는 모양에 따라 갈리지만 들어가는 쪽으로 본다. 실물 원통으로 재면 더 정확하다.
 */
export function judge(x: { width: number; length: number; ball?: boolean }): Outcome {
  if (x.ball) return x.width <= HOLE ? "in" : x.width <= BALL ? "ball" : "out";
  if (x.width > HOLE) return "out";
  return x.length <= DEEP ? "in" : "long";
}

/** 태어난 날에서 36개월이 되는 날. 그달에 없는 날(2월 29일)은 그달 마지막 날로 한다. */
export function turns36(birth: string): string {
  const [y, m, d] = birth.split("-").map(Number);
  const last = new Date(Date.UTC(y + 3, m, 0)).getUTCDate();
  return `${y + 3}-${String(m).padStart(2, "0")}-${String(Math.min(d, last)).padStart(2, "0")}`;
}

/** 하루 종일 일정 하나짜리 달력 파일. 줄바꿈 문자는 일정 형식에 맞게 바꾼다. */
export function ics(date: string, title: string, note: string, stamp: Date): string {
  const esc = (s: string) => s.replace(/[\\;,]/g, "\\$&").replace(/\r?\n/g, "\\n");
  const day = date.replaceAll("-", "");
  const next = new Date(Date.parse(`${date}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10).replaceAll("-", "");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//ssok//KO", "BEGIN:VEVENT", `UID:ssok-${day}`,
    `DTSTAMP:${stamp.toISOString().replace(/[-:]|\.\d+/g, "")}`, `DTSTART;VALUE=DATE:${day}`, `DTEND;VALUE=DATE:${next}`,
    `SUMMARY:${esc(title)}`, `DESCRIPTION:${esc(note)}`, "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${esc(title)}`,
    "TRIGGER:PT9H", "END:VALARM", "END:VEVENT", "END:VCALENDAR"];
  // 한 줄은 75바이트까지라 넘는 줄만 한글 24자마다 접는다. 날짜 줄을 접으면 못 읽는 달력 앱이 있을 수 있다.
  return lines.flatMap((l) => new TextEncoder().encode(l).length <= 75 ? [l] : l.match(/^.{1,24}|.{1,23}/gu)!.map((p, i) => (i ? ` ${p}` : p))).join("\r\n") + "\r\n";
}

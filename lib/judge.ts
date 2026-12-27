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

export const CARD_LONG = 85.6; // 신용카드 긴 변

/** 사진으로 잰 값은 err 비율만큼 틀릴 수 있다. 가장 작게 봐도 안 들어갈 때만 out, 가장 크게 봐도 들어갈 때만 in. */
export function photoJudge(x: { width: number; length: number; ball?: boolean }, err: number): "in" | "maybe" | "out" {
  // 긴 쪽과 폭을 바꿔 눌러도 같은 판정이 나오게 한다.
  const width = Math.min(x.width, x.length), length = Math.max(x.width, x.length);
  const scaled = (k: number) => judge({ ...x, width: width * k, length: length * k });
  if (scaled(1 - err) === "out") return "out";
  return swallows(scaled(1 + err)) ? "in" : "maybe";
}

/** 아기가 삼킬 수 있다고 보는 결과 */
export const swallows = (o: Outcome) => o === "in" || o === "ball";

export type Sample = { name: string; width: number; length: number; ball?: boolean; square?: boolean; why: string; book?: boolean };
// 맞히기 문제. 한쪽 답만 눌러서는 다 맞지 않게 섞는다.
export const SAMPLES: Sample[] = [
  { name: "탁구공", width: 40, length: 40, ball: true, why: "지름 40mm라 원통에는 안 들어가지만, 공은 44.5mm 구멍으로 봅니다." },
  { name: "한 변 4cm 나무 블록", width: 40, length: 40, square: true, why: "탁구공과 똑같이 4cm지만 네모라 원통에 걸립니다. 공은 목을 막기 쉬워 기준이 더 엄합니다." },
  { name: "지름 3cm 블록", width: 30, length: 30, why: "AI가 삼킬 위험이 없다고 한 크기가 지름 3cm부터였습니다." },
  { name: "지름 4.5cm 고무공", width: 45, length: 45, ball: true, why: "공을 보는 44.5mm 구멍보다 0.5mm 큽니다. 눌려서 작아지는 공은 따로 조심하세요." },
  { name: "500원 동전", width: 26.5, length: 26.5, why: "지름 26.5mm입니다." },
  { name: "AAA 건전지", width: 10.5, length: 44.5, why: "폭 10.5mm, 길이 44.5mm입니다. 건전지는 크기와 상관없이 삼키면 위험합니다. 건전지 칸이 나사로 잠기는지 확인하세요.", book: true },
];

/** 주소의 quiz 값. 0부터 문제 수까지의 정수만 받는다. */
export const rivalScore = (v: string | null) => (v !== null && /^\d$/.test(v) && +v <= SAMPLES.length ? +v : null);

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

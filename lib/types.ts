export type Question = { slug: string; text: string; category: string };
/** e: 답변이 말한 이름의 slug, risk: 삼킴이나 작은 부품을 말한 문장, size: 그중 길이를 숫자로 적은 문장, age: 36개월 이상 제품이라고 알린 문장, lock: 건전지 칸이 잠기는지 보라는 문장 */
export type Answer = { q: string; w: string; m: string; e: string[]; risk: string | null; size: string | null; age: string | null; lock: string | null };
export type Data = {
  /** 자료를 마지막으로 받은 날 */
  at: string;
  /** 그 뒤로 새 자료를 받다가 실패한 날. 받으면 사라진다. */
  failed?: string;
  weeks: string[]; models: Record<string, string>; categories: Record<string, string>;
  questions: Question[]; names: Record<string, string>; answers: Answer[];
};

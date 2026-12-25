import { card } from "@/lib/card";
import { data, question, tally, toys } from "@/lib/data";

export async function GET(_: Request, { params }: { params: Promise<{ kind: string; slug: string }> }) {
  const { kind, slug } = await params;
  const q = kind === "q" && question(slug);
  if (q) {
    const t = tally(data.answers.filter((a) => a.q === slug));
    return card(q.text, `AI 답 ${t.total}편 중 삼킴을 말한 답은 ${t.risk}편, 크기를 적은 답은 ${t.size}편입니다. 자료: GenRank.com`);
  }
  const x = kind === "t" && toys.find((x) => x.slug === slug);
  if (x) return card(x.name, "떨어지는 부품을 폰 위에 올려 아기가 삼킬 크기인지 재 보세요. 자료: GenRank.com");
  return new Response("그림이 없습니다.", { status: 404 });
}

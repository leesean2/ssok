import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Quote from "@/components/Quote";
import Said from "@/components/Said";
import { asked, data, question, tally, toys, week } from "@/lib/data";
import { genrank, weekLabel } from "@/lib/site";

type Props = { params: Promise<{ slug: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => data.questions.map(({ slug }) => ({ slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const q = question(slug);
  if (!q) return {};
  const t = tally(data.answers.filter((a) => a.q === slug));
  return { title: q.text, description: `"${q.text}"에 대한 AI 답 ${t.total}편 중 삼킴이나 작은 부품을 말한 답은 ${t.risk}편입니다. 추천받은 장난감의 부품을 폰 위에 올려 재 보세요.`, alternates: { canonical: `/q/${slug}` }, openGraph: { images: [`/card/q/${slug}`] } };
}

export default async function Page({ params }: Props) {
  const { slug } = await params;
  const q = question(slug);
  if (!q) notFound();
  const list = data.answers.filter((a) => a.q === slug);
  const t = tally(list);
  const said = list.filter((a) => a.risk);
  const named = toys.filter((x) => x.list.some((a) => a.q === slug)).slice(0, 12);
  return (
    <>
      <section className="slab">
      <h1>{q.text}</h1>
      <p>최근 {data.weeks.length}주 동안 AI가 한 답 {t.total}편 중 <b>{t.risk}편</b>이 삼킴이나 작은 부품을 말했고, 크기를 숫자로 적은 답은 <b>{t.size}편</b>입니다.</p>
      <p><Link className="button" href={`/?q=${slug}`}>받은 장난감 재 보기</Link></p>
      </section>
      {named.length > 0 && <section className="slab tint"><h2>이 질문에서 AI가 말한 장난감</h2>
        <ul className="tags">{named.map((x) => <li key={x.slug}><Link href={`/t/${encodeURIComponent(x.slug)}`}>{x.name}</Link></li>)}</ul></section>}
      <section className="slab"><h2>AI마다 말했을까</h2>
      <Said asked={asked} q={slug} week={week} /></section>
      <section className="slab tint">
      <h2>삼킴을 말한 문장</h2>
      {said.length ? said.map((a) => <Quote key={a.w + a.m} a={a} text={a.risk!} />) : <p>이 질문의 답에는 삼킴이나 작은 부품을 말한 문장이 없습니다. 말하지 않았다고 안전하다는 뜻은 아닙니다.</p>}
      <p className="src">자료: <a href={genrank.question(slug)}>GenRank.com의 이 질문</a>, <a href={genrank.category(q.category)}>{data.categories[q.category]}</a>, {weekLabel(week)} 측정까지</p>
      </section>
    </>
  );
}

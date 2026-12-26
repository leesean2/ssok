import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Quote from "@/components/Quote";
import { data, model, question, tally, toys, week } from "@/lib/data";
import { genrank, weekLabel } from "@/lib/site";

type Props = { params: Promise<{ slug: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => toys.map(({ slug }) => ({ slug }));
const find = async (params: Props["params"]) => {
  const slug = decodeURIComponent((await params).slug);
  return toys.find((x) => x.slug === slug);
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const x = await find(params);
  if (!x) return {};
  return { title: `${x.name} 부품, 삼킬 수 있는 크기일까`, description: `최근 ${data.weeks.length}주 동안 AI 답 ${x.list.length}편에 나온 이름입니다. 떨어지는 부품을 폰 위의 31.7mm 원에 올려 재 보세요.`, alternates: { canonical: `/t/${encodeURIComponent(x.slug)}` }, openGraph: { images: [`/card/t/${encodeURIComponent(x.slug)}`] } };
}

export default async function Page({ params }: Props) {
  const x = await find(params);
  if (!x) notFound();
  const t = tally(x.list);
  const asked = [...new Set(x.list.map((a) => a.q))];
  return (
    <>
      <section className="slab">
      <h1>{x.name}</h1>
      <p>최근 {data.weeks.length}주 동안 AI 답 {t.total}편에 나왔습니다. 그 가운데 {t.risk}편에 삼킴이나 작은 부품을 조심하라는 문장이 있었습니다. 그 문장이 이 장난감을 두고 한 말은 아닐 수 있습니다.</p>
      <p><Link className="button" href={`/?t=${encodeURIComponent(x.slug)}&q=${asked[0]}`}>이 장난감 부품 재 보기</Link></p>
      <p>이 서비스는 {x.name}의 부품 크기를 알지 못합니다. 같은 이름이라도 제품마다 부품이 다르니, 손에 든 것을 재 보세요.</p>
      </section>
      <section className="slab tint">
      <h2>AI가 이 이름을 말한 질문</h2>
      <ul className="links">{asked.map((q) => <li key={q}><Link href={`/q/${q}`}>{question(q)?.text}</Link> <span>{[...new Set(x.list.filter((a) => a.q === q).map((a) => model(a.m)))].join(", ")}</span></li>)}</ul>
      {t.risk > 0 && <><h2>같은 답에 있던 삼킴 문장</h2>{x.list.filter((a) => a.risk).slice(0, 5).map((a) => <Quote key={a.w + a.q + a.m} a={a} text={a.risk!} />)}</>}
      <p className="src">자료: <a href={genrank.toy(x.slug)}>GenRank.com의 {x.name}</a>, {weekLabel(week)} 측정까지</p>
      </section>
    </>
  );
}

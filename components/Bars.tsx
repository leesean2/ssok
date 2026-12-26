import Lit from "@/components/Lit";

/** 이름마다 전체 가운데 몇 편인지 막대로 보여 준다. */
export const Track = ({ n, total }: { n: number; total: number }) => <i className="bar-track" aria-hidden="true"><Lit color="#e7e5eb" /><i style={{ width: `${(n / (total || 1)) * 100}%` }}><Lit color="#050505" /></i></i>;

export default function Bars({ rows }: { rows: { name: string; n: number; total: number }[] }) {
  return <ul className="bar-list">{rows.map((r) => <li key={r.name}><span className="bar-name">{r.name}</span><span className="bar-val"><strong>{r.n}</strong> / {r.total}편</span><Track {...r} /></li>)}</ul>;
}

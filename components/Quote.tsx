import { model, question } from "@/lib/data";
import { genrank, weekLabel } from "@/lib/site";
import type { Answer } from "@/lib/types";

export default function Quote({ a, text }: { a: Answer; text: string }) {
  return (
    <figure className="quote">
      <blockquote>{text}</blockquote>
      <figcaption>{model(a.m)}, {weekLabel(a.w)}. 질문: <a href={genrank.question(a.q)}>{question(a.q)?.text}</a></figcaption>
    </figure>
  );
}

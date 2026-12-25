const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
export const SITE = process.env.NEXT_PUBLIC_SITE_URL || (host ? `https://${host}` : "http://localhost:3000");
export const REPO = "https://github.com/leesean2/ssok";
const GENRANK = "https://www.genrank.com/ko-kr";
export const genrank = {
  home: GENRANK,
  category: (key: string) => `${GENRANK}/c/${encodeURIComponent(key)}`,
  toy: (slug: string) => `${GENRANK}/e/${encodeURIComponent(slug)}`,
  question: (slug: string) => `${GENRANK}/q/${encodeURIComponent(slug)}`,
};
export const STANDARD = "https://kats.go.kr/content.do?cmsid=530&mode=view&page=3&cid=22221";
export const weekLabel = (w: string) => `${w.slice(0, 4)}년 ${+w.slice(5, 7)}월 ${+w.slice(8)}일 주`;

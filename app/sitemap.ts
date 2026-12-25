import { data, toys, week } from "@/lib/data";
import { SITE } from "@/lib/site";
export default () => ["", ...data.questions.map((q) => `/q/${q.slug}`), ...toys.map((x) => `/t/${encodeURIComponent(x.slug)}`)]
  .map((p) => ({ url: SITE + p, lastModified: week }));

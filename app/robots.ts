import { SITE } from "@/lib/site";
export default () => ({ rules: { userAgent: "*", allow: "/" }, sitemap: `${SITE}/sitemap.xml` });

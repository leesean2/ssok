import type { NextConfig } from "next";

// 페이지를 미리 만들어 두므로 요청마다 nonce를 넣을 수 없어 인라인 스크립트를 허용한다. 외부 스크립트는 막는다.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self' data:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

export default {
  poweredByHeader: false,
  turbopack: { root: import.meta.dirname },
  outputFileTracingIncludes: {
    "/card/**": [
      "./node_modules/@fontsource/gasoek-one/files/gasoek-one-{korean,latin}-400-normal.woff",
      "./node_modules/pretendard/dist/public/static/Pretendard-SemiBold.otf",
    ],
  },
  headers: async () => [{
    source: "/:path*",
    headers: [
      { key: "Content-Security-Policy", value: csp },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
    ],
  }],
} satisfies NextConfig;

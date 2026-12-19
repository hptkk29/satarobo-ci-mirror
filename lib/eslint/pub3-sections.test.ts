// PS-v3 N-4 — override ESLint cho components/public/v3/sections/** (ADR-PS-02 §5).
// Dùng ESLint Node API lint một đoạn mã với filePath giả (cùng kiểu db-restriction.test.ts).
import { beforeAll, describe, expect, it } from "vitest";
import { readdirSync } from "node:fs";
import { resolve } from "node:path";
import { ESLint } from "eslint";

const eslint = new ESLint();
const KHOI = "components/public/v3/sections/chung/__pub3_probe__/index.tsx";

async function lint(filePath: string, code: string) {
  const [res] = await eslint.lintText(code, { filePath });
  return res!.messages.filter((m) => m.ruleId === "no-restricted-imports");
}
const nap = (spec: string) => `import * as x from ${JSON.stringify(spec)}\nexport const y = x\n`;

// Lần lintText đầu nạp cả config + typescript-eslint (~30s). Warm-up trước.
beforeAll(async () => {
  await lint("lib/__warmup__.ts", "export const a = 1\n");
}, 90_000);

describe("[PUB3-ES-01] khối V3 (sections/**) bị chặn", () => {
  it.each([
    ["@/lib/db", "@/lib/db"],
    ["đường tương đối tới lib/db", "../../../../../../lib/db"],
    ["@/lib/db-scope", "@/lib/db-scope"],
    ["đường tương đối tới lib/db-scope", "../../../../../../lib/db-scope"],
    ["@/lib/portal/db", "@/lib/portal/db"],
    ["@prisma/client", "@prisma/client"],
    ["@prisma/client/runtime/library", "@prisma/client/runtime/library"],
  ])("[PUB3-ES-01a] import %s → lỗi (khối phải thuần, dữ liệu đi qua binding)", { timeout: 60_000 }, async (_t, spec) => {
    const msgs = await lint(KHOI, nap(spec));
    expect(msgs.length, spec).toBe(1);
    expect(msgs[0]!.message).toContain("@prisma/client");
  });

  it("[PUB3-ES-01a2] `import type` từ @prisma/client cũng bị chặn (kiểu Prisma cũng kéo DB vào khối)", { timeout: 60_000 }, async () => {
    const msgs = await lint(KHOI, 'import type { Prisma } from "@prisma/client"\nexport type T = Prisma.JsonValue\n');
    expect(msgs.length).toBe(1);
  });

  it.each(["recharts", "recharts/lib/x", "@/components/charts", "@/components/charts/line-chart"])(
    "[PUB3-ES-01b] import %s → lỗi (khối Recharts được CHÉP LẠI vào override)",
    { timeout: 60_000 },
    async (spec) => {
      const msgs = await lint(KHOI, nap(spec));
      expect(msgs.length, spec).toBe(1);
      expect(msgs[0]!.message).toMatch(/Recharts/);
    },
  );

  it.each([
    "@/components/public/pub-design/pub-fx",
    "@/components/public/pub-design/linh-3d",
    "@/components/public/pub-design/use-pub-3d",
    "@/components/public/pub-design/pub-3d-thuan",
    "../../../../pub-design/pub-fx",
  ])("[PUB3-ES-01c] import mô-đun V2 %s → lỗi", { timeout: 60_000 }, async (spec) => {
    const msgs = await lint(KHOI, nap(spec));
    expect(msgs.length, spec).toBe(1);
    expect(msgs[0]!.message).toContain("hieu-ung");
  });

  it.each(["@/app/(public)/pub-design/chung.css", "@/app/(public)/pub-design/ggd2-token.css", "../../../../../../app/(public)/pub-design/trang-chu.css", "@/components/public/pub-design/phan-bo-sung.css"])(
    "[PUB3-ES-01d] import CSS artifact V2 %s → lỗi",
    { timeout: 60_000 },
    async (spec) => {
      const msgs = await lint(KHOI, nap(spec));
      expect(msgs.length, spec).toBe(1);
      expect(msgs[0]!.message).toContain("CSS artifact V2");
    },
  );

  it("[PUB3-ES-01d2] mọi CSS artifact V2 trong app/(public)/pub-design/ (trừ pub3-*) vẫn bị chặn: kiểm theo danh sách tệp THẬT", { timeout: 60_000 }, async () => {
    const thatSu = readdirSync(resolve(process.cwd(), "app/(public)/pub-design")).filter((f) => f.endsWith(".css") && !f.startsWith("pub3-"));
    expect(thatSu.length).toBeGreaterThan(10);
    for (const f of thatSu) {
      const msgs = await lint(KHOI, nap(`@/app/(public)/pub-design/${f}`));
      expect(msgs.length, f).toBe(1);
    }
  });

  it("[PUB3-ES-01e] khối ở nhóm miền cũng bị chặn (glob sections/**, không chỉ sections/chung)", { timeout: 60_000 }, async () => {
    const msgs = await lint("components/public/v3/sections/tin-tuc/__probe__/index.tsx", nap("@/lib/db"));
    expect(msgs.length).toBe(1);
  });
});

describe("[PUB3-ES-02] điều khối V3 ĐƯỢC phép + đối chứng ngoài phạm vi", () => {
  it.each(["@/components/public/pub-design/pub-anh", "@/lib/public-site/kieu", "react", "../../ui/nut"])(
    "[PUB3-ES-02a] khối V3 import %s → sạch",
    { timeout: 60_000 },
    async (spec) => {
      expect((await lint(KHOI, nap(spec))).length, spec).toBe(0);
    },
  );

  it.each(["@/app/(public)/pub-design/pub3-token.css", "../../../../../../app/(public)/pub-design/pub3-token.css", "@/app/(public)/pub-design/pub3-moi.css"])(
    "[PUB3-ES-02f] CSS V3 %s → sạch (ADR-PS-02 §5 đặt pub3-*.css ở pub-design/)",
    { timeout: 60_000 },
    async (spec) => {
      expect((await lint(KHOI, nap(spec))).length, spec).toBe(0);
    },
  );

  it("[PUB3-ES-02b] ĐỐI CHỨNG: `hieu-ung/` (ngoài sections) vẫn được import mô-đun V2 (điểm nối fx/3D)", { timeout: 60_000 }, async () => {
    expect((await lint("components/public/v3/hieu-ung/__probe__.ts", nap("@/components/public/pub-design/pub-fx"))).length).toBe(0);
  });

  it("[PUB3-ES-02c] ĐỐI CHỨNG: tệp V3 ngoài sections/ vẫn bị chặn Recharts như khối client chung", { timeout: 60_000 }, async () => {
    expect((await lint("components/public/v3/ui/__probe__.tsx", nap("recharts"))).length).toBe(1);
  });

  it("[PUB3-ES-02d] ĐỐI CHỨNG: trang public V2 vẫn được import @/lib/db (override không rò ra ngoài sections/)", { timeout: 60_000 }, async () => {
    expect((await lint("app/(public)/khoa-hoc/__probe__/x.ts", nap("@/lib/db"))).length).toBe(0);
    expect((await lint("components/public/home/__probe__.tsx", nap("@/lib/db"))).length).toBe(0);
  });

  it("[PUB3-ES-02e] khối V3 hiện có (sections/chung/*) lint sạch no-restricted-imports bằng chính cấu hình thật", { timeout: 120_000 }, async () => {
    const kq = await eslint.lintFiles(["components/public/v3/sections/**/*.{ts,tsx}"]);
    expect(kq.length).toBeGreaterThan(0);
    for (const r of kq) expect(r.messages.filter((m) => m.ruleId === "no-restricted-imports"), r.filePath).toEqual([]);
  });
});

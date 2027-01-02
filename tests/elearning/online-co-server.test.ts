// @vitest-environment node
/**
 * [ONL-CO-SERVER-*] Cờ `ELEARNING_ONLINE_ENABLED` ở PHÍA MÁY CHỦ cho Server Action + API admin của khu Online (FLAG-AUDIT L6; Owner: «Action ghi Online phải kiểm flag phía
 * server. Không để flag OFF chỉ ẩn UI nhưng API vẫn ghi được.»).
 *
 * Bốn lớp canh (không cần DB — NOT RUN: các `onl-*-db.test.ts` cần Postgres local, không đụng ở đây):
 *  A. NGUỒN `_actions.ts`: MỌI export đi qua `dinhNghia` (= `defineAction(gacCoOnline(cfg))`); không còn `defineAction(` trần; không tệp nào khác nạp `lib/elearning-online/actions`.
 *  B. NGUỒN phát hiện: mọi tệp "use server" chạm miền Online phải thuộc DANH SÁCH ĐÃ PHÂN LOẠI (thêm tệp action Online mới mà chưa gác ⇒ đỏ); action portal gọi `chanKhiOnlineTat()`
 *     trước `await` đầu; 3 API công khai đi qua hàm `xu*` có cờ ở câu lệnh đầu.
 *  C. NGUỒN route: MỌI `route.ts` dưới `app/api/elearning/online/` gọi `chanApiOnlineKhiTat()` và dùng kết quả, TRƯỚC `await` đầu.
 *  D. HÀNH VI: cờ OFF ⇒ NOT_FOUND, handler KHÔNG chạy, DB KHÔNG bị chạm, KHÔNG ghi audit — cho TẤT CẢ cấu hình action (đối chứng dương: cờ ON ⇒ handler chạy); thiếu quyền vẫn
 *     PERMISSION_DENIED (cờ không làm lộ trạng thái cho người không có quyền); 5 route trả 404 trước khi đọc phiên.
 *
 * Lưới mã nguồn là lưới MONG MANH (luật 11): neo vào chuỗi hẹp, bỏ chú thích trước khi quét, và đã được cấy lỗi để thấy đỏ.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";

const h = vi.hoisted(() => ({
  can: vi.fn((..._a: unknown[]) => true),
  audit: vi.fn(async (..._a: unknown[]) => undefined),
  phien: vi.fn(async () => null as unknown),
  dbChạm: vi.fn(),
}));
vi.mock("@/lib/permissions/can", () => ({ can: h.can }));
vi.mock("@/lib/db-scope", () => ({ scopedDb: () => ({}) }));
vi.mock("@/lib/audit/audit-log", () => ({ writeAudit: h.audit }));
vi.mock("@/lib/auth/live-session", () => ({ requireLiveSession: h.phien }));
// DB giả: BẤT KỲ truy cập nào cũng ghi nhận rồi ném — cờ OFF mà chạm DB là đỏ.
vi.mock("@/lib/db", () => ({
  db: new Proxy({}, { get: (_t, k) => { h.dbChạm(String(k)); throw new Error(`DB bị chạm: ${String(k)}`); } }),
}));

import * as cauHinh from "../../lib/elearning-online/actions";
import { runAction, type ActionConfig } from "../../lib/actions/factory";
import type { Actor } from "../../lib/auth/actor";
import { assertOnlineEnabled, gacCoOnline } from "../../lib/elearning-online/cong-co";
import { chanApiOnlineKhiTat } from "../../lib/elearning/api-gate";

const GOC = process.cwd();
const doc = (p: string) => readFileSync(join(GOC, p), "utf8");
/** Bỏ chú thích để đếm/so vị trí trên MÃ, không trên lời giải thích (luật 11). */
const chiMa = (src: string) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/[^\n]*/g, "$1");

function lietKe(thuMuc: string, loc: (f: string) => boolean): string[] {
  const kq: string[] = [];
  const di = (d: string) => {
    for (const t of readdirSync(join(GOC, d))) {
      if (t === "node_modules" || t === ".next") continue;
      const p = `${d}/${t}`;
      if (statSync(join(GOC, p)).isDirectory()) di(p);
      else if (loc(p)) kq.push(p);
    }
  };
  di(thuMuc);
  return kq;
}

/** Lần đọc ĐẦU quét ~5400 tệp: trên HDD lạnh đo 68 s (hơn timeout mặc định 15 s) ⇒ hai ca gọi `maNguon()` dùng timeout riêng. Các lần sau dùng cache. */
const TIMEOUT_QUET_CAY = 180_000;

/** Duyệt `app`/`lib`/`components` MỘT lần, đọc mỗi tệp MỘT lần (ổ HDD chậm): trả `[đường dẫn, nội dung thô]` của mã nguồn không phải test. */
let _maNguon: [string, string][] | null = null;
function maNguon(): [string, string][] {
  _maNguon ??= ["app", "lib", "components"].flatMap((d) => lietKe(d, (f) => /\.tsx?$/.test(f) && !/\.(test|spec)\.tsx?$/.test(f))).map((f) => [f, doc(f)] as [string, string]);
  return _maNguon;
}

const ACTIONS_ONLINE = "app/(elearning)/elearning/online/_actions.ts";
const ACTIONS_PORTAL = "app/(portal)/portal/hoc-online/actions.ts";
const CO_ONLINE_KEY = "ELEARNING_ONLINE_ENABLED";
const ENV_CU = { online: process.env[CO_ONLINE_KEY], chung: process.env.ELEARNING_ENABLED };

beforeEach(() => {
  vi.clearAllMocks();
  h.can.mockImplementation(() => true);
});
afterEach(() => {
  for (const [k, v] of [[CO_ONLINE_KEY, ENV_CU.online], ["ELEARNING_ENABLED", ENV_CU.chung]] as const) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
});

// ───────────────────────── A ─────────────────────────
describe("[ONL-CO-SERVER-A] `_actions.ts`: mọi action Online đi qua cổng cờ", () => {
  const src = chiMa(doc(ACTIONS_ONLINE));
  const cacExport = [...src.matchAll(/^export\s+(.*)$/gm)].map((m) => m[1]!);

  it("🔴 có action để canh (đối chứng: ≥ 40) và MỌI export là `const X = dinhNghia(cauHinhY);`", () => {
    expect(cacExport.length).toBeGreaterThanOrEqual(40);
    const hong = cacExport.filter((e) => !/^const\s+\w+Action\s*=\s*dinhNghia\(cauHinh\w+\);\s*$/.test(e));
    expect(hong, "export không đi qua dinhNghia").toEqual([]);
  });

  it("🔴 `defineAction(` chỉ xuất hiện MỘT lần — bên trong `dinhNghia`, và luôn bọc `gacCoOnline(cfg)`", () => {
    expect(src.match(/\bdefineAction\(/g)?.length).toBe(1);
    expect(src).toMatch(/function dinhNghia<I, T>\(cfg: ActionConfig<I, T>\)\s*\{\s*return defineAction\(gacCoOnline\(cfg\)\);\s*\}/);
  });

  it("🔴 mỗi cấu hình `cauHinh*` xuất ra từ `lib/elearning-online/actions.ts` được `_actions.ts` dùng đúng một lần (không bỏ sót, không dùng đôi)", () => {
    const khaiBao = Object.keys(cauHinh).filter((k) => k.startsWith("cauHinh"));
    expect(khaiBao.length).toBeGreaterThanOrEqual(40);
    for (const k of khaiBao) expect(src.match(new RegExp(`dinhNghia\\(${k}\\)`, "g"))?.length, k).toBe(1);
  });

  it("🔴 không tệp nào ngoài `_actions.ts` nạp `lib/elearning-online/actions` — không có đường tắt bỏ qua cổng (kể cả import tương đối trong `lib/elearning-online`)", () => {
    const nap = maNguon()
      .filter(([f, raw]) => raw.includes("/actions") && f !== "lib/elearning-online/actions.ts")
      .filter(([f, raw]) => {
        const ma = chiMa(raw);
        // `import type { … }` (chỉ kiểu, xoá sạch khi biên dịch) không phải đường tắt chạy handler.
        return /import\s+(?!type\s)[^;]*?from\s+["']@\/lib\/elearning-online\/actions["']/.test(ma) || (f.startsWith("lib/elearning-online/") && /import\s+(?!type\s)[^;]*?from\s+["']\.\/actions["']/.test(ma));
      })
      .map(([f]) => f);
    expect(nap).toEqual([ACTIONS_ONLINE]);
  }, TIMEOUT_QUET_CAY);
});

// ───────────────────────── B ─────────────────────────
describe("[ONL-CO-SERVER-B] phát hiện: mọi tệp 'use server' / API chạm miền Online đã được phân loại và gác", () => {
  const chamOnline = (s: string) => /elearning-online\/|portal\/hoc-online|hoc-online-thuan|\bonl[A-Z]\w*\s*\.|\bOnl[A-Z]\w+\b|["']onl:[a-z]+:[a-z]+["']/.test(s);

  it("🔴 mọi tệp 'use server' chạm miền Online nằm trong danh sách đã phân loại (đối chứng: tìm thấy cả hai)", () => {
    // Chỉ cần "use server" xuất hiện ở MÃ (sau khi bỏ chú thích) — chỉ thị đặt sau chú thích đầu tệp hay giữa tệp đều bị bắt.
    const tepUseServer = maNguon().filter(([, raw]) => raw.includes("use server")).map(([f, raw]) => [f, chiMa(raw)] as [string, string]).filter(([, ma]) => /["']use server["']/.test(ma));
    expect(tepUseServer.length).toBeGreaterThan(20); // có quét thật
    const chamMienOnline = tepUseServer.filter(([, ma]) => chamOnline(ma)).map(([f]) => f).sort();
    expect(chamMienOnline, "tệp action mới chạm miền Online mà chưa được phân loại + gác: thêm vào đây SAU KHI đã gác và có test").toEqual([ACTIONS_ONLINE, ACTIONS_PORTAL].sort());
  }, TIMEOUT_QUET_CAY);

  it("🔴 action portal: MỌI hàm export gọi `chanKhiOnlineTat()` TRƯỚC `await` đầu tiên", () => {
    const src = chiMa(doc(ACTIONS_PORTAL));
    const cacHam = src.split(/^export\s+async\s+function\s+/m).slice(1);
    expect(cacHam.length).toBeGreaterThanOrEqual(1);
    for (const ham of cacHam) {
      const ten = ham.slice(0, ham.indexOf("("));
      const iCo = ham.indexOf("chanKhiOnlineTat()");
      const iAwait = ham.indexOf("await ");
      expect(iCo, `${ten}: thiếu chanKhiOnlineTat()`).toBeGreaterThan(-1);
      expect(iAwait === -1 || iCo < iAwait, `${ten}: cổng cờ đứng SAU await`).toBe(true);
    }
  });

  it("🔴 cổng cờ portal thật sự `notFound()` khi OFF (hàm `chanKhiOnlineTat`)", () => {
    const src = chiMa(doc("lib/portal/hoc-online.ts"));
    expect(src).toMatch(/export function chanKhiOnlineTat\(\): void \{\s*if \(!isElearningOnlineEnabled\(\)\) notFound\(\);\s*\}/);
  });

  it("🔴 API công khai `/api/public/elearning-online/**`: mỗi route chỉ gọi hàm `xu*`, và mỗi `xu*` hỏi cờ ở CÂU LỆNH ĐẦU", () => {
    const routes = lietKe("app/api/public/elearning-online", (f) => f.endsWith("/route.ts"));
    // +1 route `hoc-thu/[bai]/video` — video học thử công khai (Owner 24/12/2026 «Web công khai, Mobile giữ OD06»); vẫn phải hỏi cờ Online ở câu lệnh đầu.
    expect(routes.length).toBe(4);
    for (const r of routes) expect(chiMa(doc(r)), r).toMatch(/return\s+xuLy(DanhSach|ChiTiet|HocThu|VideoHocThu)\(/);
    const http = chiMa(doc("lib/elearning-online/cong-khai-http.ts"));
    const cacXu = http.split(/^export\s+async\s+function\s+/m).slice(1);
    expect(cacXu.length).toBe(4);
    for (const x of cacXu) {
      const than = x.slice(x.indexOf("{") + 1).trimStart();
      expect(than.startsWith("if (!isElearningOnlineEnabled()) return tat();"), x.slice(0, 30)).toBe(true);
    }
  });
});

// ───────────────────────── C ─────────────────────────
describe("[ONL-CO-SERVER-C] mọi route admin Online gọi cổng cờ Online trước await đầu", () => {
  const routes = lietKe("app/api/elearning/online", (f) => f.endsWith("/route.ts"));

  it("tìm thấy đủ 7 route (lưới không rỗng; +1 `video` tải video bài học, Owner 13/12/2026; +1 `video/xem-truoc` nhân viên xem trước, Owner 22/12/2026; +1 `anh-bia` ảnh bìa khoá, Owner 22/12/2026)", () => {
    expect(routes.length).toBe(7);
  });

  for (const r of routes) {
    it(`${r} dùng chanApiOnlineKhiTat() và TRẢ KẾT QUẢ trước await đầu tiên`, () => {
      const m = chiMa(doc(r));
      const gate = m.indexOf("chanApiOnlineKhiTat()");
      expect(gate, "thiếu chanApiOnlineKhiTat()").toBeGreaterThan(-1);
      // Gọi mà bỏ kết quả là cổng trang trí.
      expect(m, "kết quả cổng không được dùng để return").toMatch(/=\s*chanApiOnlineKhiTat\(\);\s*if\s*\(\w+\)\s*return\s+\w+\s*;/);
      const awaitDau = m.indexOf("await ");
      expect(awaitDau === -1 || gate < awaitDau, "cổng đứng SAU một await").toBe(true);
    });
  }
});

// ───────────────────────── D ─────────────────────────
describe("[ONL-CO-SERVER-D] hành vi: cờ OFF ⇒ chặn sạch, cờ ON ⇒ y nguyên", () => {
  const actor = { userId: "u1" } as unknown as Actor;
  const meta = { actorName: "test" };
  const tatCa = Object.entries(cauHinh).filter(([k, v]) => k.startsWith("cauHinh") && typeof v === "object" && v !== null && "handler" in v) as unknown as [string, ActionConfig<unknown, unknown>][];
  /** Chỉ thay phần KHÔNG thuộc đối tượng canh (schema/target/lý do) để ép vào thẳng cổng cờ; quyền, handler thật giữ nguyên. */
  const tho = (c: ActionConfig<unknown, unknown>): ActionConfig<unknown, unknown> => ({ ...c, schema: z.unknown(), target: undefined, requireReason: false });

  it("có đủ cấu hình để canh (đối chứng: 43; +1 `cauHinhDatAnhBia` Owner 22/12/2026)", () => {
    expect(tatCa.length).toBe(43);
  });

  it("🔴 cờ OFF (vắng biến) ⇒ MỌI cấu hình trả NOT_FOUND; handler thật KHÔNG chạy, DB không bị chạm, không ghi audit", async () => {
    delete process.env[CO_ONLINE_KEY];
    for (const [ten, c] of tatCa) {
      const { res, paths } = await runAction(gacCoOnline(tho(c)), actor, {}, meta);
      expect(res.ok, ten).toBe(false);
      if (!res.ok) expect(res.error, ten).toMatchObject({ code: "NOT_FOUND", message: "Tính năng chưa được bật" });
      expect(paths, ten).toEqual([]);
    }
    expect(h.dbChạm).not.toHaveBeenCalled();
    expect(h.audit).not.toHaveBeenCalled();
  });

  it('🔴 chỉ chuỗi "true" mới mở — "1"/"True"/"false"/"" vẫn bị chặn (fail-closed)', async () => {
    const [, c] = tatCa[0]!;
    for (const v of ["1", "True", "TRUE", "false", "yes", ""]) {
      process.env[CO_ONLINE_KEY] = v;
      const { res } = await runAction(gacCoOnline(tho(c)), actor, {}, meta);
      expect(res.ok, JSON.stringify(v)).toBe(false);
    }
    expect(h.dbChạm).not.toHaveBeenCalled();
  });

  it("ĐỐI CHỨNG DƯƠNG: cờ ON ⇒ MỌI cấu hình chạm handler đúng một lần với đúng ngữ cảnh và trả kết quả của handler (cổng không nuốt/đổi gì)", async () => {
    process.env[CO_ONLINE_KEY] = "true";
    for (const [ten, c] of tatCa) {
      const handler = vi.fn(async (_ctx: unknown) => ({ entityId: "e1", data: { ten }, daGhiAudit: true })); // khai tham số để `mock.calls[0]![0]` có kiểu (TS2493)
      const { res } = await runAction(gacCoOnline({ ...tho(c), handler }), actor, { x: 1 }, meta);
      expect(res, ten).toEqual({ ok: true, data: { ten } });
      expect(handler, ten).toHaveBeenCalledTimes(1);
      expect(handler.mock.calls[0]![0], ten).toMatchObject({ actor, input: { x: 1 }, actorName: "test" });
    }
  });

  it("cờ ON ⇒ lỗi nghiệp vụ của handler gốc vẫn đi nguyên (ActionError không bị cổng đổi mã)", async () => {
    process.env[CO_ONLINE_KEY] = "true";
    const { ActionError } = await import("../../lib/actions/factory");
    const [, c] = tatCa[0]!;
    const handler = vi.fn(async () => { throw new ActionError("KHOA_KHONG_TON_TAI", "Khoá không tồn tại"); });
    const { res } = await runAction(gacCoOnline({ ...tho(c), handler }), actor, {}, meta);
    expect(res).toEqual({ ok: false, error: { code: "KHOA_KHONG_TON_TAI", message: "Khoá không tồn tại", field: undefined } });
  });

  it("🔴 thứ tự `can()` → cờ: thiếu quyền + cờ OFF ⇒ PERMISSION_DENIED (không dò được trạng thái cờ khi không có quyền)", async () => {
    delete process.env[CO_ONLINE_KEY];
    h.can.mockImplementation(() => false);
    const [, c] = tatCa[0]!;
    const { res } = await runAction(gacCoOnline(tho(c)), actor, {}, meta);
    expect(res).toMatchObject({ ok: false, error: { code: "PERMISSION_DENIED" } });
  });

  it("gacCoOnline KHÔNG đổi quyền/schema/audit của cấu hình (chỉ chèn cổng ở handler)", () => {
    for (const [ten, c] of tatCa) {
      const g = gacCoOnline(c);
      expect({ ten, name: g.name, permission: g.permission, module: g.module, entityType: g.entityType, auditAction: g.auditAction, revalidate: g.revalidate, requireReason: g.requireReason, schema: g.schema, target: g.target })
        .toEqual({ ten, name: c.name, permission: c.permission, module: c.module, entityType: c.entityType, auditAction: c.auditAction, revalidate: c.revalidate, requireReason: c.requireReason, schema: c.schema, target: c.target });
    }
  });

  it("assertOnlineEnabled: OFF ném NOT_FOUND, ON không ném", () => {
    delete process.env[CO_ONLINE_KEY];
    expect(() => assertOnlineEnabled()).toThrowError("Tính năng chưa được bật");
    process.env[CO_ONLINE_KEY] = "true";
    expect(() => assertOnlineEnabled()).not.toThrow();
  });

  it("chanApiOnlineKhiTat: OFF ⇒ 404 NOT_FOUND; ON ⇒ null", async () => {
    delete process.env[CO_ONLINE_KEY];
    const r = chanApiOnlineKhiTat();
    expect(r?.status).toBe(404);
    expect(((await r!.json()) as { error: { code: string } }).error.code).toBe("NOT_FOUND");
    process.env[CO_ONLINE_KEY] = "true";
    expect(chanApiOnlineKhiTat()).toBeNull();
  });

  describe("6 route admin Online: cờ Online OFF (cờ chung ON) ⇒ 404 TRƯỚC khi đọc phiên và không chạm DB", () => {
    const req = (u: string, init?: RequestInit) => new Request(`http://localhost${u}`, init) as unknown as import("next/server").NextRequest;
    const cases: [string, () => Promise<Response>][] = [
      ["POST phoi", async () => (await import("../../app/api/elearning/online/chung-nhan/phoi/route")).POST(req("/api/elearning/online/chung-nhan/phoi", { method: "POST" }))],
      ["GET xem-thu", async () => (await import("../../app/api/elearning/online/chung-nhan/phoi/[templateId]/xem-thu/route")).GET(req("/x"), { params: Promise.resolve({ templateId: "t1" }) })],
      ["GET pdf", async () => (await import("../../app/api/elearning/online/chung-nhan/[code]/pdf/route")).GET(req("/x"), { params: Promise.resolve({ code: "SRON123456" }) })],
      ["GET mau-nhap-cau-hoi", async () => (await import("../../app/api/elearning/online/mau-nhap-cau-hoi/route")).GET(req("/api/elearning/online/mau-nhap-cau-hoi"))],
      ["POST video", async () => (await import("../../app/api/elearning/online/video/route")).POST(req("/api/elearning/online/video", { method: "POST" }))],
      ["POST anh-bia", async () => (await import("../../app/api/elearning/online/anh-bia/route")).POST(req("/api/elearning/online/anh-bia", { method: "POST" }))],
    ];
    for (const [ten, goi] of cases) {
      it(`${ten}: OFF ⇒ 404, không đọc phiên, không chạm DB`, async () => {
        process.env.ELEARNING_ENABLED = "true"; // cờ chung ON: chứng minh chính cờ ONLINE chặn
        delete process.env[CO_ONLINE_KEY];
        const r = await goi();
        expect(r.status).toBe(404);
        expect(h.phien).not.toHaveBeenCalled();
        expect(h.dbChạm).not.toHaveBeenCalled();
      }, TIMEOUT_QUET_CAY); // import động route lần đầu (PDF/R2) trên HDD lạnh có thể > 15 s
      it(`ĐỐI CHỨNG DƯƠNG ${ten}: cờ ON ⇒ đi tiếp tới bước đọc phiên (chưa đăng nhập ⇒ 401, không phải 404)`, async () => {
        process.env.ELEARNING_ENABLED = "true";
        process.env[CO_ONLINE_KEY] = "true";
        const r = await goi();
        expect(r.status).toBe(401);
        expect(h.phien).toHaveBeenCalledTimes(1);
      }, TIMEOUT_QUET_CAY);
    }
  });
});

// ───────────────────────── L7 ─────────────────────────
describe("[ONL-CO-SERVER-L7] màn nội bộ đọc dữ liệu Online chỉ khi cờ Online ON", () => {
  it("🔴 `/elearning/chung-nhan`: truy vấn, tab và khối Online đều đứng sau `isElearningOnlineEnabled()`", () => {
    const src = chiMa(doc("app/(elearning)/elearning/chung-nhan/page.tsx"));
    expect(src).toContain("const onlineBat = isElearningOnlineEnabled();");
    expect(src).toMatch(/const xemOnline = onlineBat && \(/);
    expect(src).toMatch(/onlineBat \? \["tat-ca", "nhan-vien", "hoc-vien-online"\] : \["tat-ca", "nhan-vien"\]/);
    expect(src).toMatch(/\.\.\.\(onlineBat \? \[\{ id: "hoc-vien-online"/);
    expect(src).toContain('{onlineBat && tab !== "nhan-vien" ? (');
    // truy vấn chỉ nằm sau `xemOnline`
    expect(src).toMatch(/const online = xemOnline && tab !== "nhan-vien" \? await docTatCaChungNhanOnline\(\) : null;/);
    expect(src.match(/docTatCaChungNhanOnline\(\)/g)?.length).toBe(1);
  });

  it("🔴 `/elearning/de-thi`: đọc đề Online chỉ khi cờ ON", () => {
    const src = chiMa(doc("app/(elearning)/elearning/de-thi/page.tsx"));
    expect(src).toContain('const xemDeOnline = isElearningOnlineEnabled() && can(actor, "onl:course:view");');
    expect(src).toContain("xemDeOnline ? docTatCaDeThiOnline() : Promise.resolve(null)");
    expect(src.match(/docTatCaDeThiOnline\(\)/g)?.length).toBe(1);
  });
});

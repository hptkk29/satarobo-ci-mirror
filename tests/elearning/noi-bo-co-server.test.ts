// @vitest-environment node
/**
 * [NB-CO-SERVER-*] Cờ `ELEARNING_ENABLED` ở PHÍA MÁY CHỦ cho Server Action của khu đào tạo NỘI BỘ (W18 FF-1 B / FF-7 «cô lập khi OFF», W21).
 *
 * Trước vá: 66 action nội bộ đi qua `defineAction` có `auth()` + `can()` nhưng KHÔNG hỏi cờ ⇒ cờ OFF, người có quyền gọi thẳng action ID vẫn ghi được.
 * Sau vá: mỗi binding là `defineAction(gacCoNoiBo(cfg))` (`lib/elearning/cong-co.ts`, khuôn của `gacCoOnline`).
 *
 * Bốn lớp canh (không cần DB):
 *  A. HÀNH VI trên BINDING THẬT: `defineAction` được mock thành hàm đồng nhất ⇒ mỗi export của 11 tệp `_actions.ts` LÀ cấu hình đã bọc, chạy qua `runAction` thật.
 *     Cờ OFF ⇒ NOT_FOUND, DB/scopedDb/audit KHÔNG bị chạm — tham số hoá đủ 66 (gỡ cổng ở MỘT binding ⇒ đỏ đúng ca đó). Cờ ON ⇒ đi qua cổng (handler thật chạy).
 *     Thiếu quyền ⇒ PERMISSION_DENIED dù cờ ON hay OFF (thứ tự `can()` → cờ). Quyền của từng binding khớp danh sách W18.
 *  B. LƯỚI NGUỒN chống trôi: mọi tệp "use server" dưới `app/(elearning)/elearning` thuộc danh sách ĐÃ PHÂN LOẠI; trong 11 tệp gác bằng wrapper, MỌI export là
 *     `defineAction(gacCoNoiBo(...))` và không còn `defineAction(` trần; action viết tay hỏi cờ trước mọi `await` ngoài `auth()`. Chỉ quét `app/(elearning)/elearning`
 *     (quét cả cây `app` đo 358 s trên HDD ⇒ bỏ; tệp "use server" NGOÀI khu nạp `@/lib/elearning/` đo bằng git grep ở PR W21 = 0).
 *  C. ĐƠN VỊ: `gacCoNoiBo` không đổi quyền/schema/audit; cờ ON ⇒ handler gốc được gọi đúng một lần, lỗi nghiệp vụ đi nguyên; fail-closed.
 *
 * Lưu ý phạm vi (ĐO): `auth()`/`resolveActor` (trong `defineAction`) và zod chạy TRƯỚC cổng — y như khuôn Online. «Không chạm DB» ở đây = handler, `scopedDb`
 * và audit không chạy; `resolveActor` vẫn đọc tác nhân như mọi action khác.
 *
 * Lưới mã nguồn là lưới MONG MANH (luật 11): neo vào chuỗi hẹp, bỏ chú thích trước khi quét, và đã được cấy lỗi để thấy đỏ.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";

const h = vi.hoisted(() => {
  const dbChạm = vi.fn();
  const proxyNem = (nhan: string) =>
    new Proxy(
      {},
      {
        get: (_t, k) => {
          if (k === "then") return undefined; // để `await proxy` không bị coi là thenable
          dbChạm(`${nhan}.${String(k)}`);
          throw new Error(`${nhan} bị chạm: ${String(k)}`);
        },
      },
    );
  return {
    can: vi.fn((..._a: unknown[]) => true),
    audit: vi.fn(async (..._a: unknown[]) => undefined),
    dbChạm,
    proxyNem,
  };
});
// `defineAction` đồng nhất ⇒ export của `_actions.ts` chính là cấu hình ĐÃ BỌC mà binding thật truyền vào (không bọc lại trong test).
vi.mock("@/lib/actions/define", () => ({ defineAction: (cfg: unknown) => cfg }));
vi.mock("@/lib/permissions/can", () => ({ can: h.can }));
vi.mock("@/lib/db-scope", () => ({ scopedDb: () => h.proxyNem("scopedDb") }));
vi.mock("@/lib/audit/audit-log", () => ({ writeAudit: h.audit }));
// DB giả: BẤT KỲ truy cập nào cũng ghi nhận rồi ném — cờ OFF mà chạm DB là đỏ.
vi.mock("@/lib/db", () => ({ db: h.proxyNem("db"), prisma: h.proxyNem("prisma") }));

import * as mGoc from "../../app/(elearning)/elearning/_actions";
import * as mChamBai from "../../app/(elearning)/elearning/cham-bai/_actions";
import * as mChamBaiTap from "../../app/(elearning)/elearning/cham-bai-tap/_actions";
import * as mChuongTrinh from "../../app/(elearning)/elearning/chuong-trinh/_actions";
import * as mDeNghi from "../../app/(elearning)/elearning/de-nghi/_actions";
import * as mDeThi from "../../app/(elearning)/elearning/de-thi/_actions";
import * as mGiaoBai from "../../app/(elearning)/elearning/giao-bai/_actions";
import * as mHoc from "../../app/(elearning)/elearning/hoc/_actions";
import * as mKhoCauHoi from "../../app/(elearning)/elearning/kho-cau-hoi/_actions";
import * as mKhungCham from "../../app/(elearning)/elearning/khung-cham/_actions";
import * as mSoan from "../../app/(elearning)/elearning/soan/_actions";
import { ActionError, runAction, type ActionConfig } from "../../lib/actions/factory";
import type { Actor } from "../../lib/auth/actor";
import { assertElearningEnabled, gacCoNoiBo } from "../../lib/elearning/cong-co";

const GOC = process.cwd();
const KHU = "app/(elearning)/elearning";
const doc = (p: string) => readFileSync(join(GOC, p), "utf8");
/** Bỏ chú thích để đếm/so vị trí trên MÃ, không trên lời giải thích (luật 11). */
const chiMa = (src: string) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/[^\n]*/g, "$1");

/**
 * DANH SÁCH CHUẨN 66 action nội bộ (W18 FF-1 B, sinh từ `W18-RC-ACTIONS-e2147f7ab.tsv`: mọi dòng `defineAction` không thuộc khu Online) — [thư mục, export, quyền].
 * Thêm action nội bộ mới ⇒ thêm vào đây SAU KHI đã bọc `gacCoNoiBo` (lưới B + đối chiếu ở A đỏ cho tới khi làm cả hai).
 */
const DS_66: readonly (readonly [string, string, string])[] = [
  [".", "markLessonReadAction", "elearning:lesson:learn"],
  [".", "acceptPolicyAction", "elearning:portal:access"],
  [".", "khieuNaiCoAction", "elearning:lesson:learn"],
  [".", "quyetCoAction", "elearning:video-analytics:view"],
  [".", "khaiYeuCauAction", "elearning:requirement:manage"],
  [".", "dongYeuCauAction", "elearning:requirement:manage"],
  [".", "datMucGanDanhGiaAction", "elearning:program:manage"],
  [".", "thuHoiChungNhanAction", "elearning:certificate:revoke"],
  [".", "capChungNhanTayAction", "elearning:certificate:issue"],
  [".", "khaiLuatAction", "elearning:program:manage"],
  [".", "batTatLuatAction", "elearning:program:manage"],
  [".", "soanLoTrinhAction", "elearning:content:author"],
  ["cham-bai", "chamLuotThiAction", "elearning:exam:grade"],
  ["cham-bai-tap", "chamBaiTapAction", "elearning:exam:grade"],
  ["chuong-trinh", "taoPhieuNhuCauAction", "elearning:portal:access"],
  ["chuong-trinh", "duyetPhieuNhuCauAction", "elearning:program:manage"],
  ["chuong-trinh", "taoChuongTrinhAction", "elearning:program:manage"],
  ["chuong-trinh", "taoKhoaAction", "elearning:content:author"],
  ["chuong-trinh", "taoChuongAction", "elearning:content:author"],
  ["chuong-trinh", "taoBaiAction", "elearning:content:author"],
  ["chuong-trinh", "sapThuTuAction", "elearning:content:author"],
  ["chuong-trinh", "datBatBuocAction", "elearning:content:author"],
  ["chuong-trinh", "datTuanTuAction", "elearning:content:author"],
  ["chuong-trinh", "vongDoiKhoaAction", "elearning:content:publish"],
  ["chuong-trinh", "nhanBanKhoaAction", "elearning:content:author"],
  ["chuong-trinh", "congNhanTuongDuongAction", "elearning:program:manage"],
  ["chuong-trinh", "diemDanhBuoiAction", "elearning:content:author"],
  ["de-nghi", "guiDeNghiAction", "elearning:portal:access"],
  ["de-thi", "taoDeAction", "elearning:content:author"],
  ["de-thi", "themCauVaoDeAction", "elearning:content:author"],
  ["de-thi", "goCauKhoiDeAction", "elearning:content:author"],
  ["de-thi", "sapXepDeAction", "elearning:content:author"],
  ["de-thi", "kichHoatDeAction", "elearning:content:publish"],
  ["de-thi", "suaDeAction", "elearning:content:author"],
  ["de-thi", "moKhoaThiAction", "elearning:exam:unlock"],
  ["giao-bai", "xemTruocTapNguoiHocAction", "elearning:assignment:create"],
  ["giao-bai", "taoLuotGiaoAction", "elearning:assignment:create"],
  ["giao-bai", "giaHanLuotGiaoAction", "elearning:assignment:extend"],
  ["giao-bai", "thuHoiLuotGiaoAction", "elearning:assignment:create"],
  ["giao-bai", "ghiNhanSuCoAction", "elearning:assignment:extend"],
  ["hoc", "batDauThiAction", "elearning:lesson:learn"],
  ["hoc", "luuCauTraLoiAction", "elearning:lesson:learn"],
  ["hoc", "nopBaiAction", "elearning:lesson:learn"],
  ["hoc", "nopBaiTapAction", "elearning:lesson:learn"],
  ["hoc", "nhapBaiTapAction", "elearning:lesson:learn"],
  ["kho-cau-hoi", "taoCauHoiAction", "elearning:content:author"],
  ["kho-cau-hoi", "suaCauHoiAction", "elearning:content:author"],
  ["kho-cau-hoi", "xoaCauHoiAction", "elearning:content:author"],
  ["kho-cau-hoi", "chuyenNhanhCauHoiAction", "elearning:content:author"],
  ["kho-cau-hoi", "nhanBanCauHoiAction", "elearning:content:author"],
  ["khung-cham", "taoKhungAction", "elearning:content:author"],
  ["khung-cham", "suaKhungAction", "elearning:content:author"],
  ["khung-cham", "themTieuChiAction", "elearning:content:author"],
  ["khung-cham", "suaTieuChiAction", "elearning:content:author"],
  ["khung-cham", "xoaTieuChiAction", "elearning:content:author"],
  ["khung-cham", "sapXepTieuChiAction", "elearning:content:author"],
  ["khung-cham", "kichHoatKhungAction", "elearning:content:publish"],
  ["soan", "luuBaiDocAction", "elearning:content:author"],
  ["soan", "luuBaiVideoAction", "elearning:content:author"],
  ["soan", "luuBaiVideoYoutubeAction", "elearning:content:author"],
  ["soan", "xemTruocDoiNguonAction", "elearning:content:author"],
  ["soan", "themCueAction", "elearning:content:author"],
  ["soan", "xoaCueAction", "elearning:content:author"],
  ["soan", "ganDeVaoBaiAction", "elearning:content:author"],
  ["soan", "ganKhungVaoBaiAction", "elearning:content:author"],
  ["soan", "diemDanhBuoiAction", "elearning:content:author"],
];

/** 11 tệp gác bằng `gacCoNoiBo` — thư mục ⇒ module đã nạp (qua `defineAction` đồng nhất). */
const MODULE: Record<string, Record<string, unknown>> = {
  ".": mGoc,
  "cham-bai": mChamBai,
  "cham-bai-tap": mChamBaiTap,
  "chuong-trinh": mChuongTrinh,
  "de-nghi": mDeNghi,
  "de-thi": mDeThi,
  "giao-bai": mGiaoBai,
  hoc: mHoc,
  "kho-cau-hoi": mKhoCauHoi,
  "khung-cham": mKhungCham,
  soan: mSoan,
};
const tepCua = (thuMuc: string) => (thuMuc === "." ? `${KHU}/_actions.ts` : `${KHU}/${thuMuc}/_actions.ts`);

/**
 * Action VIẾT TAY tự hỏi cờ: `nhacHocAction`, `chayThuLuatAction` (đã gác từ trước, W18 FF-1) và `timKiemNhanhAction` (#1425, vá cờ + `can("elearning:portal:access")`
 * ở W21-F1 — test hành vi ở `tim-kiem/_actions.test.ts` [HTK-A-00]).
 */
const TEP_VIET_TAY = [`${KHU}/nguoi-hoc/_actions.ts`, `${KHU}/tu-dong-hoa/_actions.ts`, `${KHU}/tim-kiem/_actions.ts`];
/** Khu Online — cờ RIÊNG `ELEARNING_ONLINE_ENABLED`, lưới riêng `online-co-server.test.ts`. */
const TEP_ONLINE = `${KHU}/online/_actions.ts`;

const CO = "ELEARNING_ENABLED";
const ENV_CU = process.env[CO];
/**
 * Cờ CON ném CÙNG lỗi `NOT_FOUND` / "Tính năng chưa được bật" trong handler (ĐO: `lib/elearning/eval-link.ts:83`, cờ `ELEARNING_EVAL_LINK_ENABLED`).
 * Để nó OFF thì `datMucGanDanhGiaAction` vẫn «bị chặn» dù gỡ cổng ⇒ ca OFF xanh giả, ca ON đỏ giả. Ghim cờ con ON để `ELEARNING_ENABLED` là biến DUY NHẤT.
 */
const CO_CON = ["ELEARNING_EVAL_LINK_ENABLED"] as const;
const ENV_CON_CU = Object.fromEntries(CO_CON.map((k) => [k, process.env[k]]));
const actor = { userId: "u1" } as unknown as Actor;
const meta = { actorName: "test" };
const LOI_CO = { code: "NOT_FOUND", message: "Tính năng chưa được bật" } as const;
/** Chỉ thay phần KHÔNG thuộc đối tượng canh (schema/target/lý do) để ép vào thẳng cổng; quyền + handler (đã bọc) giữ nguyên. */
const tho = (c: ActionConfig<unknown, unknown>): ActionConfig<unknown, unknown> => ({ ...c, schema: z.unknown(), target: undefined, requireReason: false });

const laCauHinh = (v: unknown): v is ActionConfig<unknown, unknown> => typeof v === "object" && v !== null && "handler" in v && "permission" in v;
const BINDING = DS_66.map(([thuMuc, ten, quyen]) => ({ khoa: `${thuMuc}/${ten}`, ten, quyen, cfg: MODULE[thuMuc]?.[ten] }));
const CA = BINDING.map((b) => [b.khoa, b] as const);

beforeEach(() => {
  vi.clearAllMocks();
  h.can.mockImplementation(() => true);
  for (const k of CO_CON) process.env[k] = "true";
  vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("fetch bị gọi trong test"); }));
});
afterEach(() => {
  vi.unstubAllGlobals();
  for (const [k, v] of [[CO, ENV_CU], ...Object.entries(ENV_CON_CU)] as [string, string | undefined][]) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
});

// ───────────────────────── A ─────────────────────────
describe("[NB-CO-SERVER-A] hành vi trên binding thật của 66 action", () => {
  it("🔴 đủ 66, không trùng khoá; 11 module xuất ra ĐÚNG tập action trong danh sách (không thiếu, không thừa)", () => {
    expect(DS_66.length).toBe(66);
    expect(new Set(BINDING.map((b) => b.khoa)).size).toBe(66);
    for (const [thuMuc, m] of Object.entries(MODULE)) {
      const xuat = Object.keys(m).sort();
      const mong = DS_66.filter(([t]) => t === thuMuc).map(([, ten]) => ten).sort();
      expect(xuat, tepCua(thuMuc)).toEqual(mong);
    }
  });

  it.each(CA)("🔴 %s: là cấu hình action và quyền khớp danh sách W18", (_k, b) => {
    expect(laCauHinh(b.cfg), b.khoa).toBe(true);
    expect((b.cfg as ActionConfig<unknown, unknown>).permission).toBe(b.quyen);
  });

  it.each(CA)("🔴 %s: cờ OFF (vắng biến) ⇒ NOT_FOUND; handler/scopedDb/DB/audit KHÔNG bị chạm", async (_k, b) => {
    delete process.env[CO];
    const { res, paths } = await runAction(tho(b.cfg as ActionConfig<unknown, unknown>), actor, {}, meta);
    expect(res).toEqual({ ok: false, error: { ...LOI_CO, field: undefined } });
    expect(paths).toEqual([]);
    expect(h.can).toHaveBeenCalledTimes(1); // đã đi qua can() trước cổng
    expect(h.dbChạm).not.toHaveBeenCalled();
    expect(h.audit).not.toHaveBeenCalled();
  });

  it.each(CA)('🔴 %s: chỉ đúng chuỗi "true" mới mở — "1"/"True"/"TRUE"/"false"/"yes"/"" vẫn chặn (fail-closed)', async (_k, b) => {
    for (const v of ["1", "True", "TRUE", "false", "yes", ""]) {
      process.env[CO] = v;
      const { res } = await runAction(tho(b.cfg as ActionConfig<unknown, unknown>), actor, {}, meta);
      expect(res, JSON.stringify(v)).toEqual({ ok: false, error: { ...LOI_CO, field: undefined } });
    }
    expect(h.dbChạm).not.toHaveBeenCalled();
    expect(h.audit).not.toHaveBeenCalled();
  });

  it.each(CA)("🔴 %s: thứ tự can() → cờ — thiếu quyền ⇒ PERMISSION_DENIED cả khi OFF lẫn ON (không dò được cờ), can() hỏi đúng quyền", async (_k, b) => {
    h.can.mockImplementation(() => false);
    for (const bat of [false, true]) {
      if (bat) process.env[CO] = "true";
      else delete process.env[CO];
      const { res } = await runAction(tho(b.cfg as ActionConfig<unknown, unknown>), actor, {}, meta);
      expect(res, `cờ ${bat ? "ON" : "OFF"}`).toMatchObject({ ok: false, error: { code: "PERMISSION_DENIED" } });
    }
    expect(h.can).toHaveBeenCalledWith(actor, b.quyen, undefined);
    expect(h.dbChạm).not.toHaveBeenCalled();
  });

  it.each(CA)("ĐỐI CHỨNG DƯƠNG %s: cờ ON + có quyền ⇒ đi QUA cổng (handler thật chạy; kết quả không phải lỗi cờ)", async (_k, b) => {
    process.env[CO] = "true";
    let ketQua: unknown;
    try {
      ketQua = (await runAction(tho(b.cfg as ActionConfig<unknown, unknown>), actor, {}, meta)).res;
    } catch (e) {
      ketQua = { nem: String(e) }; // handler thật ném khi chạm DB giả ⇒ đã qua cổng
    }
    expect(ketQua).not.toEqual({ ok: false, error: { ...LOI_CO, field: undefined } });
  });
});

// ───────────────────────── B ─────────────────────────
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
const laMaNguon = (f: string) => /\.tsx?$/.test(f) && !/\.(test|spec)\.tsx?$/.test(f);
const coUseServer = (raw: string) => raw.includes("use server") && /["']use server["']/.test(chiMa(raw));

describe("[NB-CO-SERVER-B] lưới nguồn: action nội bộ mới quên cổng ⇒ đỏ", () => {
  it("🔴 mọi tệp 'use server' dưới khu e-learning nằm trong danh sách ĐÃ PHÂN LOẠI (thêm tệp action mới mà chưa gác/chưa phân loại ⇒ đỏ)", () => {
    const tep = lietKe(KHU, laMaNguon).filter((f) => coUseServer(doc(f))).sort();
    expect(tep.length, "có quét thật").toBeGreaterThanOrEqual(14);
    const daPhanLoai = [...Object.keys(MODULE).map(tepCua), ...TEP_VIET_TAY, TEP_ONLINE].sort();
    expect(tep, "tệp 'use server' mới: gác bằng gacCoNoiBo + thêm vào DS_66/MODULE (hoặc gác viết tay + TEP_VIET_TAY) rồi mới thêm vào đây — KHÔNG có danh sách ngoại lệ").toEqual(daPhanLoai);
  });

  for (const thuMuc of Object.keys(MODULE)) {
    const f = tepCua(thuMuc);
    it(`🔴 ${f}: MỌI export là \`defineAction(gacCoNoiBo(...))\`, không còn \`defineAction(\` trần, nạp wrapper từ lib/elearning/cong-co`, () => {
      const src = chiMa(doc(f));
      const cacExport = [...src.matchAll(/^export\s+(.*)$/gm)].map((m) => m[1]!);
      expect(cacExport.length, "lưới không rỗng").toBeGreaterThan(0);
      const hong = cacExport.filter((e) => !/^const\s+\w+Action\s*=\s*defineAction\(gacCoNoiBo\((cauHinh\w+\)\);|\{)\s*$/.test(e));
      expect(hong, "export không đi qua gacCoNoiBo").toEqual([]);
      expect(src.match(/\bdefineAction\(/g)?.length, "defineAction( trần").toBe(src.match(/\bdefineAction\(gacCoNoiBo\(/g)?.length);
      expect(src).toMatch(/^import \{ gacCoNoiBo \} from "@\/lib\/elearning\/cong-co";$/m);
      const ten = cacExport.map((e) => /^const\s+(\w+Action)/.exec(e)?.[1]).sort();
      expect(ten).toEqual(DS_66.filter(([t]) => t === thuMuc).map(([, n]) => n).sort());
    });
  }

  for (const f of TEP_VIET_TAY) {
    it(`🔴 ${f}: mỗi hàm export hỏi isElearningEnabled() TRƯỚC mọi await ngoài auth() và trước resolveActor/scopedDb`, () => {
      const src = chiMa(doc(f));
      const cacHam = src.split(/^export\s+async\s+function\s+/m).slice(1);
      expect(cacHam.length).toBeGreaterThanOrEqual(1);
      for (const ham of cacHam) {
        const ten = ham.slice(0, ham.indexOf("("));
        const iCo = ham.indexOf("if (!isElearningEnabled()) return ");
        expect(iCo, `${ten}: thiếu cổng cờ isElearningEnabled()`).toBeGreaterThan(-1);
        const truoc = ham.slice(0, iCo);
        expect(truoc.replace("await auth()", ""), `${ten}: có await khác auth() trước cổng`).not.toMatch(/\bawait\b/);
        expect(truoc, `${ten}: đọc tác nhân/DB trước cổng`).not.toMatch(/resolveActor\(|scopedDb\(|\bdb\./);
      }
    });
  }

  it("🔴 wrapper thật sự hỏi cờ ở ĐẦU handler bọc (nguồn `lib/elearning/cong-co.ts`), và không kéo miền Online vào miền Nội bộ", () => {
    const src = chiMa(doc("lib/elearning/cong-co.ts"));
    expect(src).toMatch(/export function assertElearningEnabled\(\): void \{\s*if \(!isElearningEnabled\(\)\) throw new ActionError\("NOT_FOUND", "Tính năng chưa được bật"\);\s*\}/);
    expect(src).toMatch(/handler: async \(ctx\) => \{\s*assertElearningEnabled\(\);\s*return cfg\.handler\(ctx\);\s*\}/);
    expect(src).not.toMatch(/elearning-online/);
  });
});

// ───────────────────────── C ─────────────────────────
describe("[NB-CO-SERVER-C] đơn vị gacCoNoiBo / assertElearningEnabled", () => {
  const goc = (): ActionConfig<unknown, unknown> => ({
    name: "x",
    permission: "elearning:content:author",
    module: "elearning",
    entityType: "TrnX",
    auditAction: "UPDATE",
    schema: z.unknown(),
    revalidate: ["/elearning"],
    handler: async () => ({ entityId: "e1", data: { ok: 1 }, daGhiAudit: true }),
  }) as unknown as ActionConfig<unknown, unknown>;

  it("KHÔNG đổi quyền/schema/audit/revalidate/target (giữ nguyên tham chiếu), chỉ thay handler", () => {
    const c = goc();
    const g = gacCoNoiBo(c);
    const { handler: h1, ...con1 } = g;
    const { handler: h0, ...con0 } = c;
    expect(con1).toEqual(con0);
    expect(g.schema).toBe(c.schema);
    expect(h1).not.toBe(h0);
  });

  it("cờ ON ⇒ handler gốc được gọi ĐÚNG một lần với đúng ngữ cảnh và kết quả đi nguyên", async () => {
    process.env[CO] = "true";
    const handler = vi.fn(async (_ctx: unknown) => ({ entityId: "e1", data: { ten: "x" }, daGhiAudit: true }));
    const { res } = await runAction(gacCoNoiBo({ ...goc(), handler }), actor, { x: 1 }, meta);
    expect(res).toEqual({ ok: true, data: { ten: "x" } });
    expect(handler).toHaveBeenCalledTimes(1);
    expect(handler.mock.calls[0]![0]).toMatchObject({ actor, input: { x: 1 }, actorName: "test" });
  });

  it("cờ ON ⇒ lỗi nghiệp vụ của handler gốc đi nguyên (cổng không đổi mã)", async () => {
    process.env[CO] = "true";
    const handler = vi.fn(async () => { throw new ActionError("KHOA_KHONG_TON_TAI", "Khoá không tồn tại"); });
    const { res } = await runAction(gacCoNoiBo({ ...goc(), handler }), actor, {}, meta);
    expect(res).toEqual({ ok: false, error: { code: "KHOA_KHONG_TON_TAI", message: "Khoá không tồn tại", field: undefined } });
  });

  it("cờ OFF ⇒ handler gốc KHÔNG chạy", async () => {
    delete process.env[CO];
    const handler = vi.fn(async () => ({ entityId: "e1", data: null }));
    const { res } = await runAction(gacCoNoiBo({ ...goc(), handler }), actor, {}, meta);
    expect(res).toEqual({ ok: false, error: { ...LOI_CO, field: undefined } });
    expect(handler).not.toHaveBeenCalled();
    expect(h.audit).not.toHaveBeenCalled();
  });

  it("assertElearningEnabled: OFF ném NOT_FOUND, ON không ném", () => {
    delete process.env[CO];
    expect(() => assertElearningEnabled()).toThrowError("Tính năng chưa được bật");
    process.env[CO] = "true";
    expect(() => assertElearningEnabled()).not.toThrow();
  });
});

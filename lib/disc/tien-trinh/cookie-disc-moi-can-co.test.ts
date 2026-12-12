// @vitest-environment node
/**
 * [DISC-MOI-LUOI-*] Lưới chống TRÔI (W14 → W15): mọi nơi ĐỌC cookie của DISC MỚI (`sr_disc_tt`, `sr_disc_hs`) phải có cổng cờ DISC MỚI
 * (`isDiscMoiEnabled`); mọi nơi đọc phiên quyền lợi Góc gia đình (`sr_ggd_ql`, `docNguoiDung`) phải có cổng cờ V2 (`isGocGiaDinhV2Enabled`).
 *
 * Gốc lỗi (W14): `/api/disc/luu` (đang sống cho DISC V1) gọi `docPhienLuu` mà không có cổng ⇒ cookie `sr_disc_tt` còn sót (≤ 6 giờ sau khi tắt cờ)
 * mở luồng DISC mới. W15 (lệnh Owner 06/12): luồng DISC mới đi theo cờ RIÊNG `DISC_MOI_ENABLED`, không theo cờ V2.
 * Lưới này quét NGUỒN (không phải hành vi): thêm một nơi đọc cookie mà không nhắc cổng đúng ⇒ ĐỎ.
 * Hành vi thật của `/api/disc/luu` ở `app/api/disc/luu/route.co-disc-moi.test.ts`; của `docPhienLuu` ở `server.test.ts` [PP-SV-06].
 */
import { describe, expect, it } from "vitest";
import { join } from "node:path";
import { boChuThich, docTep, GOC_REPO, lietKeTep, tuongDoi } from "../../../tests/disc/_quet";

/** Nơi ĐỌC cookie DISC MỚI (định danh hàm đọc hoặc hằng tên cookie), sau khi bỏ chú thích. */
const DOC_COOKIE_DISC_MOI =
  /\b(?:docLeadIdTuCookie|docSubmissionIdTuCookie|docPhienLuu)\b|\bTEN_COOKIE\s*(?:\.\s*(?:tt|hs)\b|\[)|\b(?:COOKIE_TIEN_TRINH|COOKIE_HO_SO)\b|["'`](?:sr_disc_tt|sr_disc_hs)["'`]/;
/** Nơi ĐỌC phiên quyền lợi Góc gia đình V2. */
const DOC_COOKIE_GGD = /\b(?:leadIdTuCookie|docNguoiDung)\b|\bTEN_COOKIE\s*\.\s*ql\b|\bCOOKIE_QUYEN_LOI\b|["'`]sr_ggd_ql["'`]/;
const CONG_DISC_MOI = /\bisDiscMoiEnabled\b/;
const CONG_V2 = /\bisGocGiaDinhV2Enabled\b/;

/** Tệp được miễn (không tự đọc cookie từ yêu cầu, hoặc chỉ được gọi từ nơi đã có cổng — kiểm ở `NGUOI_GOI_CO_CONG`). */
const MIEN: Record<string, string> = {
  "lib/disc/tien-trinh/hop-dong.ts": "chỉ khai hằng tên cookie + schema (không đọc yêu cầu)",
  "lib/disc/tien-trinh/phien.ts": "ký/đọc THUẦN (khoá và đồng hồ được tiêm), không biết yêu cầu nào",
  "lib/goc-gia-dinh/phien-nguoi-dung.ts":
    "lõi «người này đã cho gì» của Góc gia đình (đọc cả `sr_disc_tt` để nhận SĐT đã gõ); chỉ route /api/goc-gia-dinh/phien gọi (cổng V2 — NGUOI_GOI_CO_CONG)",
};
const NGUOI_GOI_CO_CONG = ["app/api/goc-gia-dinh/phien/route.ts"];

const nguon = (rel: string) => boChuThich(docTep(join(GOC_REPO, rel)));

type Tep = { rel: string; docDiscMoi: boolean; docGgd: boolean; congDiscMoi: boolean; congV2: boolean };
function tepDocCookie(): Tep[] {
  const tep = [...lietKeTep("app", /\.(ts|tsx)$/), ...lietKeTep("lib", /\.(ts|tsx)$/), ...lietKeTep("components", /\.(ts|tsx)$/)].filter(
    (p) => !/\.(test|spec)\.(ts|tsx)$/.test(p),
  );
  return tep.flatMap((p) => {
    const ma = boChuThich(docTep(p));
    const docDiscMoi = DOC_COOKIE_DISC_MOI.test(ma);
    const docGgd = DOC_COOKIE_GGD.test(ma);
    return docDiscMoi || docGgd ? [{ rel: tuongDoi(p), docDiscMoi, docGgd, congDiscMoi: CONG_DISC_MOI.test(ma), congV2: CONG_V2.test(ma) }] : [];
  });
}

describe("[DISC-MOI-LUOI-01] mọi nơi đọc cookie DISC MỚI có cổng cờ DISC MỚI; mọi nơi đọc phiên GGD có cổng cờ V2", () => {
  const ds = tepDocCookie();

  it("lưới không rỗng và THẤY các nơi đọc đã biết (chống lưới câm)", () => {
    const rel = ds.filter((d) => d.docDiscMoi).map((d) => d.rel);
    for (const can of ["app/api/disc/luu/route.ts", "app/api/disc/gui-ho-so/route.ts", "app/api/disc/tien-trinh/route.ts", "lib/disc/tien-trinh/server.ts"]) expect(rel).toContain(can);
    expect(ds.filter((d) => d.docGgd).map((d) => d.rel)).toContain("app/api/goc-gia-dinh/phien/route.ts");
  });
  it("không tệp nào đọc cookie DISC MỚI mà thiếu `isDiscMoiEnabled` (cổng V2 KHÔNG thay được — W15)", () => {
    const thieu = ds.filter((d) => d.docDiscMoi && !d.congDiscMoi && !(d.rel in MIEN)).map((d) => d.rel);
    expect(thieu).toEqual([]);
  });
  it("không tệp nào đọc phiên quyền lợi GGD mà thiếu `isGocGiaDinhV2Enabled` (cờ DISC MỚI không mở nghiệp vụ V2)", () => {
    const thieu = ds.filter((d) => d.docGgd && !d.congV2 && !(d.rel in MIEN)).map((d) => d.rel);
    expect(thieu).toEqual([]);
  });
  it("danh sách miễn không chứa tệp không còn đọc cookie (không để miễn thừa)", () => {
    const rel = new Set(ds.map((d) => d.rel));
    expect(Object.keys(MIEN).filter((k) => !rel.has(k))).toEqual([]);
  });
  it("tệp được miễn vì «chỉ nơi có cổng gọi» thì nơi gọi có cổng V2", () => {
    for (const rel of NGUOI_GOI_CO_CONG) expect(CONG_V2.test(nguon(rel)), rel).toBe(true);
  });
});

describe("[DISC-MOI-LUOI-02] `docPhienLuu` tự mang cổng DISC MỚI ở dòng ĐẦU thân hàm", () => {
  const ma = nguon("lib/disc/tien-trinh/server.ts");
  const i = ma.indexOf("export async function docPhienLuu");
  const than = ma.slice(i, i + 400);

  it("tìm thấy hàm", () => {
    expect(i).toBeGreaterThan(-1);
  });
  it("câu lệnh đầu tiên là `if (!isDiscMoiEnabled()) return null` — trước khi đọc cookie / DB", () => {
    const sauMo = than.slice(than.indexOf("{", than.indexOf(")")) + 1).trimStart();
    expect(sauMo.startsWith("if (!isDiscMoiEnabled()) return null;")).toBe(true);
  });
  it("route /api/disc/luu lấy phiên CHỈ qua `docPhienLuu` (không tự đọc cookie DISC MỚI bằng đường khác)", () => {
    const r = nguon("app/api/disc/luu/route.ts");
    expect(r).toMatch(/\bdocPhienLuu\s*\(/);
    expect(r).not.toMatch(/\bdocLeadIdTuCookie\b|\bTEN_COOKIE\b|["'`]sr_disc_tt["'`]/);
  });
});

describe("[DISC-MOI-LUOI-03] bộ quét tự kiểm (lưới phải có răng)", () => {
  it("bắt: gọi hàm đọc cookie · hằng tên cookie · chuỗi tên cookie", () => {
    expect(DOC_COOKIE_DISC_MOI.test("const x = await docLeadIdTuCookie(req)")).toBe(true);
    expect(DOC_COOKIE_DISC_MOI.test("docCookieHeader(h, TEN_COOKIE.tt)")).toBe(true);
    expect(DOC_COOKIE_DISC_MOI.test('cookies().get("sr_disc_tt")')).toBe(true);
    expect(DOC_COOKIE_GGD.test("docCookieHeader(h, TEN_COOKIE.ql)")).toBe(true);
    expect(DOC_COOKIE_GGD.test('cookies().get("sr_ggd_ql")')).toBe(true);
  });
  it("không bắt chú thích đã bị bỏ, không bắt tên gần giống; cổng V2 không được tính là cổng DISC MỚI", () => {
    expect(DOC_COOKIE_DISC_MOI.test(boChuThich("// sr_disc_tt docPhienLuu\nconst a = 1"))).toBe(false);
    expect(DOC_COOKIE_DISC_MOI.test("const sr_disc_tt_khac = 1")).toBe(false);
    expect(CONG_DISC_MOI.test("if (!isGocGiaDinhV2Enabled()) return null;")).toBe(false);
  });
});

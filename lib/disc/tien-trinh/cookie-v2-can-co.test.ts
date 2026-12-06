// @vitest-environment node
/**
 * [DISC-LUU-V2-LUOI-*] Lưới chống TRÔI (W14): mọi nơi ĐỌC cookie do đường V2 cấp (`sr_disc_tt`, `sr_disc_hs`, `sr_ggd_ql`) phải có cổng cờ Góc gia đình V2.
 *
 * Gốc lỗi: `/api/disc/luu` (đang sống cho DISC V1 khi V2 tắt) gọi `docPhienLuu` mà không có cổng V2 ⇒ cookie `sr_disc_tt` còn sót (≤ 6 giờ sau khi tắt cờ)
 * mở luồng DISC mới. Lưới này quét NGUỒN (không phải hành vi): thêm một nơi đọc cookie V2 mà không nhắc `isGocGiaDinhV2Enabled` ⇒ ĐỎ.
 * Hành vi thật của `/api/disc/luu` nằm ở `app/api/disc/luu/route.co-v2.test.ts`; của `docPhienLuu` ở `server.test.ts` [PP-SV-06].
 */
import { describe, expect, it } from "vitest";
import { join } from "node:path";
import { boChuThich, docTep, GOC_REPO, lietKeTep, tuongDoi } from "../../../tests/disc/_quet";

/** Nơi ĐỌC cookie V2 (định danh hàm đọc hoặc hằng tên cookie), sau khi bỏ chú thích. */
const DOC_COOKIE_V2 =
  /\b(?:docLeadIdTuCookie|docSubmissionIdTuCookie|docPhienLuu|leadIdTuCookie|docNguoiDung)\b|\bTEN_COOKIE\s*[.[]|\b(?:COOKIE_TIEN_TRINH|COOKIE_HO_SO|COOKIE_QUYEN_LOI)\b|["'`](?:sr_disc_tt|sr_disc_hs|sr_ggd_ql)["'`]/;

/** Tệp được miễn (không tự đọc cookie từ yêu cầu, hoặc chỉ được gọi từ nơi đã có cổng — kiểm ở `NGUOI_GOI_CO_CONG`). */
const MIEN: Record<string, string> = {
  "lib/disc/tien-trinh/hop-dong.ts": "chỉ khai hằng tên cookie + schema (không đọc yêu cầu)",
  "lib/disc/tien-trinh/phien.ts": "ký/đọc THUẦN (khoá và đồng hồ được tiêm), không biết yêu cầu nào",
  "lib/goc-gia-dinh/phien-nguoi-dung.ts": "lõi «người này đã cho gì»; chỉ route /api/goc-gia-dinh/phien gọi (có cổng — xem NGUOI_GOI_CO_CONG)",
};
const NGUOI_GOI_CO_CONG = ["app/api/goc-gia-dinh/phien/route.ts"];

const nguon = (rel: string) => boChuThich(docTep(join(GOC_REPO, rel)));

function tepDocCookieV2(): { rel: string; coCong: boolean }[] {
  const tep = [...lietKeTep("app", /\.(ts|tsx)$/), ...lietKeTep("lib", /\.(ts|tsx)$/), ...lietKeTep("components", /\.(ts|tsx)$/)].filter(
    (p) => !/\.(test|spec)\.(ts|tsx)$/.test(p),
  );
  return tep.flatMap((p) => {
    const ma = boChuThich(docTep(p));
    return DOC_COOKIE_V2.test(ma) ? [{ rel: tuongDoi(p), coCong: /\bisGocGiaDinhV2Enabled\b/.test(ma) }] : [];
  });
}

describe("[DISC-LUU-V2-LUOI-01] mọi nơi đọc cookie V2 đều có cổng cờ V2 (hoặc nằm trong danh sách miễn có lý do)", () => {
  const ds = tepDocCookieV2();

  it("lưới không rỗng và THẤY các nơi đọc đã biết (chống lưới câm)", () => {
    const rel = ds.map((d) => d.rel);
    for (const can of ["app/api/disc/luu/route.ts", "app/api/disc/gui-ho-so/route.ts", "app/api/disc/tien-trinh/route.ts", "lib/disc/tien-trinh/server.ts"]) expect(rel).toContain(can);
  });
  it("không tệp nào đọc cookie V2 mà thiếu `isGocGiaDinhV2Enabled`", () => {
    const thieu = ds.filter((d) => !d.coCong && !(d.rel in MIEN)).map((d) => d.rel);
    expect(thieu).toEqual([]);
  });
  it("danh sách miễn không chứa tệp không còn đọc cookie V2 (không để miễn thừa)", () => {
    const rel = new Set(ds.map((d) => d.rel));
    expect(Object.keys(MIEN).filter((k) => !rel.has(k))).toEqual([]);
  });
  it("tệp được miễn vì «chỉ nơi có cổng gọi» thì nơi gọi có cổng", () => {
    for (const rel of NGUOI_GOI_CO_CONG) expect(/\bisGocGiaDinhV2Enabled\b/.test(nguon(rel)), rel).toBe(true);
  });
});

describe("[DISC-LUU-V2-LUOI-02] `docPhienLuu` tự mang cổng V2 ở dòng ĐẦU thân hàm", () => {
  const ma = nguon("lib/disc/tien-trinh/server.ts");
  const i = ma.indexOf("export async function docPhienLuu");
  const than = ma.slice(i, i + 400);

  it("tìm thấy hàm", () => {
    expect(i).toBeGreaterThan(-1);
  });
  it("câu lệnh đầu tiên là `if (!isGocGiaDinhV2Enabled()) return null` — trước khi đọc cookie / DB", () => {
    const sauMo = than.slice(than.indexOf("{", than.indexOf(")")) + 1).trimStart();
    expect(sauMo.startsWith("if (!isGocGiaDinhV2Enabled()) return null;")).toBe(true);
  });
  it("route /api/disc/luu lấy phiên CHỈ qua `docPhienLuu` (không tự đọc cookie V2 bằng đường khác)", () => {
    const r = nguon("app/api/disc/luu/route.ts");
    expect(r).toMatch(/\bdocPhienLuu\s*\(/);
    expect(r).not.toMatch(/\bdocLeadIdTuCookie\b|\bTEN_COOKIE\b|["'`]sr_disc_tt["'`]/);
  });
});

describe("[DISC-LUU-V2-LUOI-03] bộ quét tự kiểm (lưới phải có răng)", () => {
  it("bắt: gọi hàm đọc cookie · hằng tên cookie · chuỗi tên cookie", () => {
    expect(DOC_COOKIE_V2.test("const x = await docLeadIdTuCookie(req)")).toBe(true);
    expect(DOC_COOKIE_V2.test("docCookieHeader(h, TEN_COOKIE.tt)")).toBe(true);
    expect(DOC_COOKIE_V2.test('cookies().get("sr_disc_tt")')).toBe(true);
  });
  it("không bắt chú thích đã bị bỏ, không bắt tên gần giống", () => {
    expect(DOC_COOKIE_V2.test(boChuThich("// sr_disc_tt docPhienLuu\nconst a = 1"))).toBe(false);
    expect(DOC_COOKIE_V2.test("const sr_disc_tt_khac = 1")).toBe(false);
  });
});

// @vitest-environment node
// [NQND] Trình sửa FORM trang /nhuong-quyen: mô tả ô nhập phải KHỚP schema công khai (không thiếu / thừa khoá ở mọi tầng), và làm sạch
// không làm rơi ô tuỳ chọn đã có chữ (round-trip). Nếu ai thêm trường vào schema mà quên form ⇒ [NQND-02] đỏ.
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { MUC_NOI_DUNG } from "@/lib/public-site/noi-dung-trang";
import {
  MUC_NQ,
  TRUONG_MUC_NQ,
  banTuDongChay,
  dayVaoLichSuNq,
  dongBoTheo,
  dongGoiBanNq,
  lamSach,
  mucKhacNhau,
  phanTichBanNq,
  phanTichLichSuNq,
  taoRong,
  banRong,
  type TruongNq,
} from "./noi-dung-thuan";

const SCHEMA = MUC_NOI_DUNG["nhuong-quyen"] as unknown as Record<string, z.ZodType>;

/** Bóc optional / nullable để lấy lõi. */
function loi(s: z.ZodType): z.ZodType {
  let x = s as z.ZodType & { unwrap?: () => z.ZodType };
  while (x instanceof z.ZodOptional || x instanceof z.ZodNullable) x = (x as z.ZodOptional<z.ZodType>).unwrap() as typeof x;
  return x;
}

/** So khoá descriptor ↔ schema, đệ quy vào object / mảng object. Trả danh sách lệch. */
function lech(truong: readonly TruongNq[], s: z.ZodType, duong: string): string[] {
  const o = loi(s);
  if (!(o instanceof z.ZodObject)) return [`${duong}: schema không phải object`];
  const shape = o.shape as Record<string, z.ZodType>;
  const ra: string[] = [];
  const khoaT = truong.map((t) => t.khoa).sort();
  const khoaS = Object.keys(shape).sort();
  if (JSON.stringify(khoaT) !== JSON.stringify(khoaS)) ra.push(`${duong}: form [${khoaT}] ≠ schema [${khoaS}]`);
  for (const t of truong) {
    const con = shape[t.khoa];
    if (!con) continue;
    const batBuocSchema = !(con instanceof z.ZodOptional);
    if (t.loai === "chu" && t.batBuoc !== batBuocSchema) ra.push(`${duong}.${t.khoa}: bắt buộc form=${t.batBuoc} schema=${batBuocSchema}`);
    if (t.loai === "ds") {
      const m = loi(con);
      if (!(m instanceof z.ZodArray)) ra.push(`${duong}.${t.khoa}: không phải mảng`);
      else ra.push(...lech(t.con, m.element as z.ZodType, `${duong}.${t.khoa}[]`));
    }
  }
  return ra;
}

/** Mẫu ĐẦY ĐỦ: mọi ô (kể cả tuỳ chọn) có chữ. */
function mauDay(truong: readonly TruongNq[], goc?: Record<string, unknown>): Record<string, unknown> {
  const ra: Record<string, unknown> = {};
  const g = goc ?? ra;
  for (const t of truong) {
    if (t.loai === "chu") ra[t.khoa] = `${t.nhan} mẫu`.slice(0, t.toiDa);
    else if (t.loai === "nut") ra[t.khoa] = { nhan: "Nút", href: "#dang-ky" };
    else if (t.loai === "ds") ra[t.khoa] = Array.from({ length: Math.max(2, t.toiThieu) }, () => mauDay(t.con, g));
    else if (t.loai === "dsChu") ra[t.khoa] = Array.from({ length: t.theo ? (g[t.theo] as unknown[]).length : t.toiThieu }, (_, i) => `ô ${i + 1}`);
    else ra[t.khoa] = [((g[t.theo] as unknown[]) ?? []).map((_, i) => `v${i}`)];
  }
  return ra;
}

describe("[NQND] form nội dung trang nhượng quyền", () => {
  it("[NQND-02] mô tả ô nhập KHỚP schema công khai ở mọi tầng (khoá + bắt buộc)", () => {
    expect(Object.keys(SCHEMA).sort()).toEqual([...MUC_NQ].sort());
    const ra = MUC_NQ.flatMap((m) => lech(TRUONG_MUC_NQ[m], SCHEMA[m]!, m));
    expect(ra).toEqual([]);
  });

  it.each(MUC_NQ)("[NQND-01] %s: mẫu đầy đủ (mọi ô tuỳ chọn có chữ) → làm sạch = nguyên vẹn VÀ qua schema công khai", (m) => {
    const t = TRUONG_MUC_NQ[m];
    // Thứ tự khoá trong mô tả: danh sách `theo` (gói / cột) đứng TRƯỚC danh sách phụ thuộc nó.
    const mau = mauDay(t);
    expect(lamSach(t, mau)).toEqual(mau);
    const r = SCHEMA[m]!.safeParse(lamSach(t, mau));
    expect(r.success, JSON.stringify(r.error?.issues?.slice(0, 2))).toBe(true);
    expect(r.data).toEqual(mau);
  });

  it("[NQND-03] làm sạch: tuỳ chọn trống ⇒ bỏ khoá; bắt buộc trống ⇒ giữ «» (máy chủ báo); nút trống cả hai ⇒ bỏ; khoá lạ ⇒ bỏ; cắt khoảng trắng", () => {
    const v = lamSach(TRUONG_MUC_NQ.hero, { tieuDe: "  T  ", nhan: "   ", moTa: "", nutChinh: { nhan: " ", href: "" }, nutPhu: { nhan: "Gọi", href: " tel:0905 " }, la: 1 });
    expect(v).toEqual({ tieuDe: "T", nutPhu: { nhan: "Gọi", href: "tel:0905" } });
    expect(lamSach(TRUONG_MUC_NQ.hero, {})).toEqual({ tieuDe: "" });
  });

  it("[NQND-04] đồng bộ số ô theo gói / cột: thêm gói ⇒ mỗi dòng phí thêm ô; bớt cột ⇒ mỗi dòng lưới bớt ô", () => {
    const phi = dongBoTheo(TRUONG_MUC_NQ.phi, { tieuDe: "P", goi: [{ ten: "A" }, { ten: "B" }, { ten: "C" }], dong: [{ nhan: "x", giaTri: ["1"] }] });
    expect((phi.dong as { giaTri: string[] }[])[0]!.giaTri).toEqual(["1", "", ""]);
    const tinh = dongBoTheo(TRUONG_MUC_NQ["so-lieu-tinh"], { tieuDe: "T", cot: ["a", "b"], dong: [["1", "2", "3"]] });
    expect(tinh.dong).toEqual([["1", "2"]]);
    expect(taoRong(TRUONG_MUC_NQ.phi)).toEqual({ tieuDe: "", goi: [{ ten: "" }], dong: [{ nhan: "", giaTri: [""] }] });
  });

  it("[NQND-05] bản trang: đóng gói ↔ phân tích; dòng chạy hỏng ⇒ mục null; so khác theo nội dung, không theo thứ tự khoá", () => {
    const b = { ...banRong(), hero: { tieuDe: "A", moTa: "B" } };
    expect(phanTichBanNq(dongGoiBanNq(b))).toEqual(b);
    expect(phanTichBanNq("{hỏng")).toBeNull();
    expect(phanTichBanNq(JSON.stringify({ hero: "chuỗi" }))).toBeNull();
    const chay = banTuDongChay([
      { contentKey: "hero", contentValue: JSON.stringify({ moTa: "B", tieuDe: "A" }) },
      { contentKey: "phi", contentValue: "{hỏng" },
      { contentKey: "khong-co", contentValue: "{}" },
    ]);
    expect(chay.phi).toBeNull();
    expect(mucKhacNhau(chay, b)).toEqual([]);
    expect(mucKhacNhau(chay, { ...b, phi: { tieuDe: "P" } })).toEqual(["phi"]);
  });

  it("[NQND-06] lịch sử ≤ 10, mới nhất trước; phần tử hỏng bị bỏ", () => {
    let ls = phanTichLichSuNq(null);
    for (let i = 0; i < 12; i++) ls = dayVaoLichSuNq(ls, { luc: `t${i}`, boi: "A", ban: banRong() });
    expect(ls).toHaveLength(10);
    expect(ls[0]!.luc).toBe("t11");
    expect(phanTichLichSuNq(JSON.stringify([{ luc: 1 }, { luc: "x", boi: "B", ban: banRong() }]))).toHaveLength(1);
  });
});

/**
 * [KC1-TH-*] KC-1 — luật THUẦN của hai kỳ quyền (`hai-ky.ts`). Ngày TUYỆT ĐỐI, `now` truyền vào. Ca qua đường thật + Postgres: `tests/elearning/onl-kc1-hai-ky-db.test.ts`.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { tinhHanMoi } from "./thoi-han";
import { coThoiGianMuaAnTrongSo, cotTuHaiKy, docHaiKy, dongMangQuyenTraPhi, hanhDongTheoKy, hieuLucSauCap, hieuLucSauThuHoi, kyMienPhiDangHieuLuc, tungCoKyMienPhi, xetMuaTruocKhiTraTien, type DongQuyenHaiKy, type HaiKy, type Ky } from "./hai-ky";

const d = (nam: number, thang: number, ngay: number) => new Date(Date.UTC(nam, thang - 1, ngay, 5, 0, 0));
const NOW = d(2026, 11, 20);
const KY6 = { loai: "THANG" as const, soThang: 6 };
/** Hạn 6 tháng như máy chủ tính (cuối ngày giờ Việt Nam). */
const han6 = (hanHienTai?: Date) => tinhHanMoi({ ky: KY6, now: NOW, ...(hanHienTai ? { hanHienTai, anchorDay: 1 } : {}) }).hetHan!;
const ky = (hetHan: Date | null, o: Partial<Ky> = {}): Ky => ({ batDau: d(2026, 9, 1), hetHan, anchorDay: 1, thuHoiLuc: null, ...o });
const dong = (h: HaiKy, o: Partial<DongQuyenHaiKy> = {}): DongQuyenHaiKy => ({ ...hieuLucSauCap(h), startsAt: d(2026, 9, 1), revokedAt: null, ...cotTuHaiKy(h), ...o });
const COT_RONG = { paidStartsAt: null, paidExpiresAt: null, paidAnchorDay: null, paidRevokedAt: null, freeStartsAt: null, freeExpiresAt: null, freeAnchorDay: null, freeRevokedAt: null };

describe("[KC1-TH] hiệu lực của hai kỳ", () => {
  it("[KC1-TH-01] hạn hiệu lực = kỳ xa nhất chưa thu hồi; nguồn + neo của CHÍNH kỳ đó; trọn đời thắng; bằng nhau ⇒ trả phí", () => {
    const a = ky(d(2027, 1, 1), { anchorDay: 7 });
    const b = ky(d(2027, 5, 1), { anchorDay: 9 });
    expect(hieuLucSauCap({ traPhi: a, mienPhi: b })).toEqual({ status: "ACTIVE", source: "FREE_GRANT", expiresAt: b.hetHan, anchorDay: 9 });
    expect(hieuLucSauCap({ traPhi: b, mienPhi: a })).toEqual({ status: "ACTIVE", source: "PURCHASE", expiresAt: b.hetHan, anchorDay: 9 });
    expect(hieuLucSauCap({ traPhi: a, mienPhi: ky(null) })).toMatchObject({ source: "FREE_GRANT", expiresAt: null });
    expect(hieuLucSauCap({ traPhi: a, mienPhi: ky(a.hetHan) })).toMatchObject({ source: "PURCHASE" });
    expect(hieuLucSauCap({ traPhi: { ...b, thuHoiLuc: NOW }, mienPhi: a })).toMatchObject({ source: "FREE_GRANT", expiresAt: a.hetHan });
  });

  it("[KC1-TH-02] sau thu hồi: còn kỳ học được ⇒ ACTIVE; kỳ còn lại đã hết hạn / không có ⇒ REVOKED và giữ nguyên hạn cũ", () => {
    const truoc = { status: "ACTIVE" as const, source: "PURCHASE" as const, expiresAt: d(2027, 5, 1), anchorDay: 9 };
    const cat: Ky = ky(d(2027, 5, 1), { thuHoiLuc: NOW });
    expect(hieuLucSauThuHoi({ traPhi: cat, mienPhi: ky(d(2027, 1, 1)) }, truoc, NOW)).toMatchObject({ status: "ACTIVE", source: "FREE_GRANT", expiresAt: d(2027, 1, 1) });
    expect(hieuLucSauThuHoi({ traPhi: cat, mienPhi: ky(NOW) }, truoc, NOW)).toEqual({ ...truoc, status: "REVOKED" }); // hết đúng giây này = không còn
    expect(hieuLucSauThuHoi({ traPhi: cat, mienPhi: null }, truoc, NOW)).toEqual({ ...truoc, status: "REVOKED" });
  });

  it("[KC1-TH-09] 🔴 «dòng còn quyền đã trả tiền» (cổng thu hồi tay): kỳ trả phí chưa thu hồi kể cả hết hạn ⇒ có; đã thu hồi ⇒ không; đời cũ theo `source`", () => {
    const mf = ky(d(2027, 5, 1));
    expect(dongMangQuyenTraPhi(dong({ traPhi: ky(d(2027, 1, 1)), mienPhi: mf }), [])).toBe(true);
    expect(dongMangQuyenTraPhi(dong({ traPhi: ky(d(2026, 10, 1)), mienPhi: mf }), []), "đã hết hạn vẫn là quyền đã mua").toBe(true);
    expect(dongMangQuyenTraPhi(dong({ traPhi: ky(d(2027, 1, 1), { thuHoiLuc: NOW }), mienPhi: mf }), [{ kind: "REVOKED", source: "PURCHASE" }, { kind: "GRANTED", source: "PURCHASE" }])).toBe(false);
    expect(dongMangQuyenTraPhi(dong({ traPhi: null, mienPhi: mf }), [{ kind: "GRANTED", source: "FREE_GRANT" }])).toBe(false);
    const doiCu = { status: "ACTIVE" as const, startsAt: d(2026, 9, 1), expiresAt: d(2027, 1, 1), anchorDay: 1, revokedAt: null, ...COT_RONG };
    expect(dongMangQuyenTraPhi({ ...doiCu, source: "PURCHASE" }, [])).toBe(true);
    expect(dongMangQuyenTraPhi({ ...doiCu, source: "FREE_GRANT" }, [])).toBe(false);
  });

  it("[KC1-TH-10] 🔴 thời gian mua ẨN trong sổ (lỗi K1): đi từ mới về cũ — gặp lượt cấp từ MUA ⇒ có; gặp lượt đã cắt phần mua hoặc lượt MỞ LẠI ⇒ không", () => {
    const s = (kind: string, source: "PURCHASE" | "FREE_GRANT" | null) => ({ kind, source });
    const mua = s("RENEWED", "PURCHASE");
    const goc = s("GRANTED", "FREE_GRANT");
    expect(coThoiGianMuaAnTrongSo([mua, goc])).toBe(true);
    expect(coThoiGianMuaAnTrongSo([s("RENEWED", "FREE_GRANT"), mua, goc])).toBe(true);
    expect(coThoiGianMuaAnTrongSo([s("REVOKED", "FREE_GRANT"), mua, goc]), "cắt riêng miễn phí không xoá phần mua").toBe(true);
    expect(coThoiGianMuaAnTrongSo([s("REVOKED", null), mua, goc])).toBe(false);
    expect(coThoiGianMuaAnTrongSo([s("REVOKED", "PURCHASE"), mua, goc])).toBe(false);
    expect(coThoiGianMuaAnTrongSo([s("REOPENED_AFTER_EXPIRY", "FREE_GRANT"), mua, goc])).toBe(false);
    expect(coThoiGianMuaAnTrongSo([s("REOPENED_AFTER_REVOKE", "FREE_GRANT"), mua, goc])).toBe(false);
    expect(coThoiGianMuaAnTrongSo([s("REOPENED_AFTER_EXPIRY", "PURCHASE"), goc]), "mở lại BẰNG tiền").toBe(true);
    expect(coThoiGianMuaAnTrongSo([])).toBe(false);
  });

  it("[KC1-TH-03] đời cũ (8 cột NULL) = một kỳ theo `source`; REVOKED ⇒ kỳ đã thu hồi", () => {
    const cu: DongQuyenHaiKy = { status: "ACTIVE", source: "FREE_GRANT", startsAt: d(2026, 9, 1), expiresAt: null, anchorDay: 3, revokedAt: null, ...COT_RONG };
    expect(docHaiKy(cu)).toEqual({ doiCu: true, traPhi: null, mienPhi: { batDau: d(2026, 9, 1), hetHan: null, anchorDay: 3, thuHoiLuc: null } });
    expect(docHaiKy({ ...cu, source: "PURCHASE", status: "REVOKED", revokedAt: NOW })).toMatchObject({ mienPhi: null, traPhi: { thuHoiLuc: NOW } });
  });

  it("[KC1-TH-04] 🔴 cột hiệu lực KHÔNG khớp hai kỳ (mã cũ ghi sau khi lùi bản) ⇒ cột hiệu lực thắng", () => {
    const h: HaiKy = { traPhi: ky(d(2027, 5, 1)), mienPhi: ky(d(2027, 1, 1)) };
    expect(docHaiKy(dong(h)).doiCu).toBe(false);
    // mã cũ thu hồi cả dòng
    const thuHoi = docHaiKy(dong(h, { status: "REVOKED", revokedAt: NOW }));
    expect(thuHoi).toMatchObject({ doiCu: true, mienPhi: null, traPhi: { thuHoiLuc: NOW } });
    // mã cũ gia hạn: đổi expiresAt
    expect(docHaiKy(dong(h, { expiresAt: d(2028, 1, 1) }))).toMatchObject({ doiCu: true, traPhi: { hetHan: d(2028, 1, 1) }, mienPhi: null });
    // mã cũ mở lại: đổi source
    expect(docHaiKy(dong(h, { source: "FREE_GRANT" }))).toMatchObject({ doiCu: true, traPhi: null });
    // mã cũ cấp lại sau thu hồi toàn bộ: ACTIVE nhưng mọi kỳ đã thu hồi
    const het: HaiKy = { traPhi: ky(d(2027, 5, 1), { thuHoiLuc: NOW }), mienPhi: null };
    expect(docHaiKy({ status: "ACTIVE", source: "PURCHASE", startsAt: NOW, expiresAt: d(2027, 6, 1), anchorDay: 1, revokedAt: null, ...cotTuHaiKy(het) })).toMatchObject({ doiCu: true, traPhi: { thuHoiLuc: null, hetHan: d(2027, 6, 1) } });
  });

  it("[KC1-TH-05] tên lượt cấp: trạng thái hiệu lực đứng trước; đang học mà mở thêm kỳ ⇒ TAO_MOI; kỳ đích còn ⇒ GIA_HAN", () => {
    const dang = { trangThai: "ACTIVE" as const, hetHan: d(2027, 1, 1), anchorDay: 1 };
    expect(hanhDongTheoKy(null, null, NOW)).toBe("TAO_MOI");
    expect(hanhDongTheoKy({ ...dang, trangThai: "REVOKED" }, null, NOW)).toBe("MO_LAI_SAU_THU_HOI");
    expect(hanhDongTheoKy({ ...dang, hetHan: d(2026, 1, 1) }, null, NOW)).toBe("MO_LAI_SAU_HET_HAN");
    expect(hanhDongTheoKy(dang, null, NOW)).toBe("TAO_MOI");
    expect(hanhDongTheoKy(dang, ky(d(2026, 1, 1)), NOW)).toBe("TAO_MOI");
    expect(hanhDongTheoKy(dang, ky(d(2027, 1, 1)), NOW)).toBe("GIA_HAN");
  });
});

describe("[KC1-TH] cổng TRƯỚC KHI TRẢ TIỀN", () => {
  const xet = (h: HaiKy | null, o: { ky?: typeof KY6 | { loai: "TRON_DOI" }; choPhepGiaHan?: boolean } = {}) => xetMuaTruocKhiTraTien({ now: NOW, quyen: h ? dong(h) : null, ky: o.ky ?? KY6, choPhepGiaHan: o.choPhepGiaHan ?? false });

  it("[KC1-TH-06] đang học miễn phí ⇒ MUA mới (không GIA_HAN, không bị chặn dù tắt gia hạn); hạn trả phí tính từ `now`", () => {
    const r = xet({ traPhi: null, mienPhi: ky(d(2028, 1, 1)) });
    expect(han6().toISOString()).toBe("2027-05-20T16:59:59.999Z"); // ngày TUYỆT ĐỐI: hết ngày 20/05/2027 giờ VN
    expect(r).toMatchObject({ ok: true, loaiMua: "MUA", muaLai: false, hetHanTraPhiMoi: han6(), hetHanMoi: d(2028, 1, 1), kyMienPhi: { hetHan: d(2028, 1, 1) } });
    // kỳ miễn phí đã hết thì không còn được nêu
    expect(xet({ traPhi: null, mienPhi: ky(d(2026, 1, 1)) })).toMatchObject({ ok: true, loaiMua: "MUA", kyMienPhi: null });
  });

  it("[KC1-TH-07] 🔴 miễn phí TRỌN ĐỜI còn hiệu lực ⇒ không nhận tiền (khoá bán trọn đời lẫn có hạn); đã thu hồi thì mua được", () => {
    for (const k of [{ loai: "TRON_DOI" as const }, KY6]) expect(xet({ traPhi: null, mienPhi: ky(null) }, { ky: k })).toMatchObject({ ok: false, ma: "DA_TRON_DOI" });
    expect(xetMuaTruocKhiTraTien({ now: NOW, quyen: dong({ traPhi: null, mienPhi: ky(null) }, { status: "REVOKED", revokedAt: NOW, paidStartsAt: null, freeRevokedAt: NOW }), ky: KY6, choPhepGiaHan: false })).toMatchObject({ ok: true, loaiMua: "MUA" });
  });

  it("[KC1-TH-08] kỳ trả phí còn ⇒ luật gia hạn cũ (tắt ⇒ từ chối; bật ⇒ nối từ hạn TRẢ PHÍ, không từ hạn miễn phí dài hơn); đã hết / thu hồi ⇒ MUA LẠI", () => {
    const h: HaiKy = { traPhi: ky(d(2027, 1, 1)), mienPhi: ky(d(2029, 1, 1)) };
    expect(xet(h)).toMatchObject({ ok: false, ma: "KHOA_KHONG_CHO_GIA_HAN" });
    expect(han6(d(2027, 1, 1)).toISOString()).toBe("2027-07-01T16:59:59.999Z");
    expect(xet(h, { choPhepGiaHan: true })).toMatchObject({ ok: true, loaiMua: "GIA_HAN", hetHanTraPhiMoi: han6(d(2027, 1, 1)), hetHanMoi: d(2029, 1, 1) });
    expect(xet({ traPhi: ky(d(2027, 1, 1), { thuHoiLuc: NOW }), mienPhi: ky(d(2029, 1, 1)) })).toMatchObject({ ok: true, loaiMua: "MUA", muaLai: true });
    expect(xet(null)).toMatchObject({ ok: true, loaiMua: "MUA", muaLai: false, kyMienPhi: null });
  });

  it("[KC1-TH-09] trần suất: kỳ miễn phí còn hạn vẫn tính dù nguồn của dòng là PURCHASE", () => {
    const r = dong({ traPhi: ky(d(2028, 1, 1)), mienPhi: ky(d(2027, 1, 1)) });
    expect(r.source).toBe("PURCHASE");
    expect(kyMienPhiDangHieuLuc(r, NOW)).not.toBeNull();
    expect(tungCoKyMienPhi(r)).toBe(true);
    expect(kyMienPhiDangHieuLuc(r, d(2027, 2, 1))).toBeNull();
    expect(tungCoKyMienPhi(r)).toBe(true);
  });
});

describe("[KC1-W] lưới dây nối", () => {
  const doc = (p: string) => readFileSync(resolve(process.cwd(), p), "utf8").replace(/\r\n/g, "\n");
  const tepTs = (thuMuc: string): string[] =>
    readdirSync(resolve(process.cwd(), thuMuc)).flatMap((t) => {
      const p = join(thuMuc, t);
      return statSync(resolve(process.cwd(), p)).isDirectory() ? tepTs(p) : /\.tsx?$/.test(t) && !/\.(test|spec)\./.test(t) ? [p.replace(/\\/g, "/")] : [];
    });

  it("[KC1-W-01] 🔴 chỉ `quyen-hoc-db.ts` GHI bảng `OnlEntitlement`; chỉ nó và `hai-ky.ts` biết tám cột kỳ", () => {
    const ghi: string[] = [];
    const biet: string[] = [];
    for (const f of [...tepTs("lib"), ...tepTs("app")]) {
      const s = doc(f);
      if (/onlEntitlement\.(create|createMany|update|updateMany|upsert|delete|deleteMany)\b/.test(s)) ghi.push(f);
      if (/\b(paid|free)(StartsAt|ExpiresAt|AnchorDay|RevokedAt)\b/.test(s)) biet.push(f);
    }
    expect(ghi).toEqual(["lib/elearning-online/quyen-hoc-db.ts"]);
    expect(biet).toEqual(["lib/elearning-online/hai-ky.ts"]);
  });

  it("[KC1-W-02] 🔴 không nơi nào lọc quyền theo `source: \"FREE_GRANT\"/\"PURCHASE\"` trong câu đọc `onlEntitlement` (một dòng có thể mang cả hai kỳ)", () => {
    const vi: string[] = [];
    for (const f of [...tepTs("lib"), ...tepTs("app")]) {
      if (/onlEntitlement\.(find\w+|count|aggregate|groupBy)\([\s\S]{0,240}?\bsource:\s*("(FREE_GRANT|PURCHASE)"|loc\.nguon)/.test(doc(f))) vi.push(f);
    }
    expect(vi).toEqual([]);
  });

  it("[KC1-W-03] phạm vi thu hồi KHÔNG có mặc định ở lõi; hoàn tiền truyền đúng `TRA_PHI`", () => {
    expect(doc("lib/elearning-online/quyen-hoc-db.ts")).toMatch(/\n {4}pham: PhamViThuHoi;\n/);
    expect(doc("lib/finance/hoan-tien-online.ts")).toMatch(/thuHoiQuyenHoc\([\s\S]{0,400}?pham: "TRA_PHI",[\s\S]{0,300}?choPhepCatTraPhi: true \}\)/);
  });

  it("[KC1-W-06] 🔴 cổng quyền trả phí: lõi BẮT BUỘC khai (không `?`, không mặc định); action quản trị lấy từ `can()`, không gõ cứng `true`; màn hỏi cùng hàm `can` với máy chủ", () => {
    expect(doc("lib/elearning-online/quyen-hoc-db.ts")).toMatch(/\n {4}choPhepCatTraPhi: boolean;\n/);
    const act = doc("lib/elearning-online/actions.ts");
    expect(act).toMatch(/const choPhepCatTraPhi = can\(actor, "onl:student:revoke-paid"\);/);
    expect(act).not.toMatch(/choPhepCatTraPhi: true/);
    expect(act).toMatch(/import \{ can \} from "@\/lib\/permissions\/can";/);
    const trang = doc("app/(elearning)/elearning/online/khoa/[courseId]/page.tsx");
    expect(trang).toMatch(/duocThuHoiTraPhi=\{canNhuMayChu\(v\.actor, "onl:student:revoke-paid"\)\}/);
    expect(trang).toMatch(/import \{ can as canNhuMayChu \} from "@\/lib\/permissions\/can";/);
  });

  it("[KC1-W-05] 🔴 tự nhận KHÔNG chạy được nếu thiếu phép kiểm đơn đang chờ (tham số bắt buộc, truyền xuống `capQuyenHoc`); lớp Mobile đưa đúng hàm của checkout", () => {
    const loi = doc("lib/elearning-online/hoc-thu-tien-do.ts");
    expect(loi).toMatch(/idempotencyKey: string; now: Date; kiemDonCho: KiemDonCho \}\): Promise<KetQuaTuNhan>/);
    expect(loi).toMatch(/chiKhiChuaCoDongQuyen: true, kiemDonCho: input\.kiemDonCho,/);
    expect(doc("lib/mobile-api/dich-vu/free-mode.ts")).toMatch(/tuNhanKhoaMienPhi\(db as never, \{[^}]*kiemDonCho: docDonGiuCho \}\)/);
  });

  it("[KC1-W-04] migration 27 CHỈ CỘNG: không DROP / UPDATE / INSERT / NOT NULL / DEFAULT", () => {
    const sql = doc("prisma/migrations/20261222090000_onl_quyen_hai_ky/migration.sql").replace(/^--.*$/gm, "");
    expect(sql.match(/ADD COLUMN IF NOT EXISTS "(paid|free)\w+" (TIMESTAMPTZ\(6\)|INTEGER);/g)).toHaveLength(8);
    expect(sql.match(/ADD COLUMN/g)).toHaveLength(8);
    for (const cam of [/\bDROP\b/i, /\bUPDATE\b/i, /\bINSERT\b/i, /\bDELETE\b/i, /\bDEFAULT\b/i, /SET NOT NULL/i, /ALTER COLUMN/i, /ALTER TYPE/i]) expect(sql, String(cam)).not.toMatch(cam);
  });
});

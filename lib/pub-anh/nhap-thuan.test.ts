// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  LS_TOI_DA,
  VE_SONG_GIAY,
  dayVaoLichSu,
  dongGoiLichSu,
  duongXemTruocAnToan,
  docVe,
  khoiPhucTuLichSu,
  phanTichBan,
  phanTichLichSu,
  taoVe,
  tronNhap,
  trangXemTruocCuaO,
  type BanAnh,
} from "./nhap-thuan";

const HOSTS = ["cdn.satarobo.vn"];
const A = { url: "https://cdn.satarobo.vn/uploads/images/a.webp", w: 1200, h: 1600 };
const B = { url: "https://cdn.satarobo.vn/uploads/images/b.webp", w: 1200, h: 1600 };
const KHOA = "k".repeat(40);
const T0 = Date.UTC(2026, 11, 4, 3, 0, 0);

describe("[PANH-N] nháp / lịch sử thuần", () => {
  it("[PANH-N01] phân tích nháp: ảnh hợp lệ / về gốc / host lạ / rác", () => {
    expect(phanTichBan(JSON.stringify(A), HOSTS)).toEqual({ loai: "anh", anh: A });
    expect(phanTichBan('{"macDinh":true}', HOSTS)).toEqual({ loai: "mac-dinh" });
    expect(phanTichBan(JSON.stringify({ ...A, url: "https://evil.com/uploads/images/a.webp" }), HOSTS)).toBeNull();
    expect(phanTichBan("{", HOSTS)).toBeNull();
  });

  it("[PANH-N02] lịch sử: đẩy vào đầu, bỏ trùng liền kề, cắt LS_TOI_DA; dòng hỏng bị bỏ", () => {
    let ls = phanTichLichSu(null, HOSTS);
    for (let i = 0; i < LS_TOI_DA + 3; i++) ls = dayVaoLichSu(ls, i % 2 ? { loai: "anh", anh: A } : { loai: "mac-dinh" }, new Date(T0 + i).toISOString());
    expect(ls).toHaveLength(LS_TOI_DA);
    expect(dayVaoLichSu(ls, ls[0]!, "2026-12-04T00:00:00Z")).toHaveLength(LS_TOI_DA);
    const raw = JSON.stringify([{ ...A, luc: "2026-12-04T00:00:00Z" }, { url: "https://evil.com/x.webp", w: 1, h: 1, luc: "x" }, { macDinh: true, luc: "2026-12-03T00:00:00Z" }]);
    expect(phanTichLichSu(raw, HOSTS).map((b) => b.loai)).toEqual(["anh", "mac-dinh"]);
    expect(phanTichLichSu(dongGoiLichSu(phanTichLichSu(raw, HOSTS)), HOSTS)).toEqual(phanTichLichSu(raw, HOSTS));
  });

  it("[PANH-N03] khôi phục: bản chọn lên chạy, bản đang chạy vào đầu; chỉ số lạ ⇒ null", () => {
    const ls = phanTichLichSu(JSON.stringify([{ ...A, luc: "2026-12-04T00:00:00Z" }, { macDinh: true, luc: "2026-12-03T00:00:00Z" }]), HOSTS);
    const kq = khoiPhucTuLichSu(ls, 0, { loai: "anh", anh: B }, "2026-12-05T00:00:00Z")!;
    expect(kq.chay).toEqual({ loai: "anh", anh: A });
    expect(kq.lichSu.map((b) => (b.loai === "anh" ? b.anh.url : "goc"))).toEqual([B.url, "goc"]);
    expect(khoiPhucTuLichSu(ls, 5, { loai: "mac-dinh" }, "x")).toBeNull();
    expect(khoiPhucTuLichSu(ls, 0.5, { loai: "mac-dinh" }, "x")).toBeNull();
  });

  it("[PANH-N04] trộn nháp vào bản chạy cho trang xem trước", () => {
    const nhap: Record<string, BanAnh> = { b: { loai: "anh", anh: B }, a: { loai: "mac-dinh" } };
    expect(tronNhap({ a: A, c: A }, nhap)).toEqual({ b: B, c: A });
  });
});

describe("[PANH-V] vé xem trước", () => {
  const NG = { uid: "qakhoaphienf8f51831ec4aa339", tv: 3 };
  it("[PANH-V01] vé đúng ⇒ còn ≤ 30 phút + đọc ra người phát; hết hạn / sai khoá / sửa hạn / sửa người / rác ⇒ null", () => {
    const ve = taoVe(KHOA, T0, NG);
    expect(docVe(ve, KHOA, T0)).toEqual({ con: VE_SONG_GIAY, uid: NG.uid, tv: NG.tv });
    expect(docVe(ve, KHOA, T0 + VE_SONG_GIAY * 1000)).toBeNull();
    expect(docVe(ve, "x".repeat(40), T0)).toBeNull();
    const [het, uid, tv, ky] = ve.split(".");
    expect(docVe(`${Number(het) + 60}.${uid}.${tv}.${ky}`, KHOA, T0)).toBeNull();
    // Đổi người phát / tokenVersion trong vé ⇒ chữ ký hỏng (không mượn vé của người khác, không «hồi sinh» vé sau thu hồi phiên).
    expect(docVe(`${het}.nguoikhac.${tv}.${ky}`, KHOA, T0)).toBeNull();
    expect(docVe(`${het}.${uid}.${Number(tv) + 1}.${ky}`, KHOA, T0)).toBeNull();
    for (const rac of [null, "", "abc", `${het}.`, `${het}.${ky}`, `${ve}x`, `${het}.${uid}.${tv}.${ky}.x`]) expect(docVe(rac, KHOA, T0)).toBeNull();
  });
  it("[PANH-V02] không tạo được vé sống quá 30 phút (kể cả khi xin dài hơn); vé có hạn xa ⇒ bị từ chối", () => {
    expect(docVe(taoVe(KHOA, T0, NG, 99999), KHOA, T0)?.con).toBe(VE_SONG_GIAY);
    expect(docVe(taoVe(KHOA, T0 + 3600_000, NG), KHOA, T0)).toBeNull();
  });
  it("[PANH-V04] vé v1 vô danh (`<hạn>.<chữ ký>`) bị từ chối; không phát vé cho người phát sai dạng", () => {
    const het = Math.floor(T0 / 1000) + 60;
    expect(docVe(`${het}.${"A".repeat(43)}`, KHOA, T0)).toBeNull();
    for (const xau of [{ uid: "", tv: 0 }, { uid: "a.b", tv: 0 }, { uid: "x".repeat(65), tv: 0 }, { uid: "u", tv: -1 }, { uid: "u", tv: 1.5 }, { uid: "u", tv: Number.NaN }])
      expect(() => taoVe(KHOA, T0, xau)).toThrow();
  });
  it("[PANH-V03] đường chuyển hướng chỉ là đường nội bộ của trang công khai", () => {
    expect(duongXemTruocAnToan("/khoa-hoc/sata7")).toBe("/khoa-hoc/sata7");
    for (const xau of ["//evil.com", "https://evil.com", "/api/x", "/admin", "/portal/a", "/_next/x", "/A B", "/x?y=1", null, ""]) expect(duongXemTruocAnToan(xau)).toBe("/");
  });
  it("[PANH-V04] trang xem trước theo nhóm đầu tiên có trang", () => {
    expect(trangXemTruocCuaO(["Về chúng tôi", "Trang chủ"])).toBe("/ve-chung-toi");
    expect(trangXemTruocCuaO(["Dùng chung (đầu/cuối trang, nút nổi, popup)"])).toBe("/");
  });
});

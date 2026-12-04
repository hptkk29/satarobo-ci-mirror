import { afterEach, describe, expect, it, vi } from "vitest";

import { caiDatKhoiDauChoBanNhap } from "@/lib/elearning-online/cai-dat-hoc-tap";
import type { BaiTrongBan } from "@/lib/elearning-online/tien-do";
import { thoiDiemHoanThanhKhoa } from "@/lib/elearning-online/thoi-diem-hoan-thanh";

import { donCuaKyQuyen, laSapHetHan } from "./dich-vu/online-hoc";
import { nhanChuongTrinh } from "./dich-vu/noi-dung-buoi";
import { THU_MUC_TAI_LIEU, originTaiLieuChoPhep, phanLoaiTepBaiTap } from "./dich-vu/tai-lieu-bai-tap";

const bai = (stableId: string, o: Partial<BaiTrongBan> = {}): BaiTrongBan => ({ stableId, chapterStableId: "c", kind: "READ", required: true, hidden: false, thuTu: 0, thuTuChuong: 0, ...o });
const xong = (id: string, ngay: number | null) => ({ lessonStableId: id, status: "COMPLETED", completedAt: ngay === null ? null : new Date(Date.UTC(2026, 10, ngay)) });
const cd = (phanTram = 100, thiCuoi = false) => ({ khoaHoanThanhPhanTramBaiBatBuoc: phanTram, thiCuoiKhoa: { ...caiDatKhoiDauChoBanNhap().thiCuoiKhoa, bat: thiCuoi } });
const ngay = (d: Date | null) => d?.getUTCDate() ?? null;

describe("[M8-MOC] thời điểm hoàn thành khoá Online", () => {
  const ba = [bai("a"), bai("b"), bai("c")];
  it("[M8-MOC-01] chưa đủ ⇒ null; đủ 100% ⇒ mốc của bài xong SAU CÙNG", () => {
    expect(thoiDiemHoanThanhKhoa(ba, [xong("a", 1), xong("b", 2)], cd())).toBeNull();
    expect(ngay(thoiDiemHoanThanhKhoa(ba, [xong("a", 9), xong("b", 2), xong("c", 5)], cd()))).toBe(9);
  });
  it("[M8-MOC-02] ngưỡng dưới 100%: mốc là lúc VỪA đủ ngưỡng, bài học thêm sau đó không đẩy mốc muộn đi", () => {
    expect(ngay(thoiDiemHoanThanhKhoa(ba, [xong("a", 1), xong("b", 2), xong("c", 20)], cd(60)))).toBe(2);
  });
  it("[M8-MOC-03] bật thi cuối: không sớm hơn lúc đạt thi; chưa đạt thi ⇒ null", () => {
    const co = [...ba, bai("thi", { kind: "FINAL_EXAM" })];
    const du = [xong("a", 1), xong("b", 2), xong("c", 3)];
    expect(thoiDiemHoanThanhKhoa(co, du, cd(100, true))).toBeNull();
    expect(ngay(thoiDiemHoanThanhKhoa(co, [...du, xong("thi", 8)], cd(100, true)))).toBe(8);
  });
  it("[M8-MOC-04] thiếu mốc completedAt của bài cần tính ⇒ null (không đoán); bài ẩn/tuỳ chọn không tính", () => {
    expect(thoiDiemHoanThanhKhoa(ba, [xong("a", 1), xong("b", null), xong("c", 3)], cd())).toBeNull();
    const co = [...ba, bai("an", { hidden: true }), bai("them", { required: false })];
    expect(ngay(thoiDiemHoanThanhKhoa(co, [xong("a", 1), xong("b", 2), xong("c", 3), xong("an", 25), xong("them", 26)], cd()))).toBe(3);
  });
});

describe("[M8-MUA] ngày mua theo sổ sự kiện quyền học", () => {
  const sk = (kind: string, source: string | null, orderId: string | null = null) => ({ kind, source, orderId });
  it("[M8-MUA-01] kỳ quyền mở bằng đơn mua ⇒ đơn đó; gia hạn sau không đổi", () => {
    expect(donCuaKyQuyen([sk("GRANTED", "PURCHASE", "o1"), sk("RENEWED", "PURCHASE", "o2")])).toBe("o1");
    expect(donCuaKyQuyen([sk("GRANTED", "PURCHASE", "o1"), sk("REVOKED", null), sk("REOPENED_AFTER_REVOKE", "PURCHASE", "o3")])).toBe("o3");
  });
  it("[M8-MUA-02] kỳ đang có được CẤP miễn phí ⇒ null, kể cả khi trước đó từng mua; chỉ tính gia hạn bằng tiền SAU lượt cấp", () => {
    expect(donCuaKyQuyen([sk("GRANTED", "FREE_GRANT")])).toBeNull();
    expect(donCuaKyQuyen([sk("GRANTED", "PURCHASE", "o1"), sk("REVOKED", null), sk("REOPENED_AFTER_REVOKE", "FREE_GRANT")])).toBeNull();
    expect(donCuaKyQuyen([sk("GRANTED", "FREE_GRANT"), sk("RENEWED", "PURCHASE", "o9")])).toBe("o9");
    expect(donCuaKyQuyen([])).toBeNull();
  });
  it("[M8-MUA-03] 🔴 KC-1: kỳ miễn phí chạy SONG SONG không che đơn đã mua; thu hồi riêng miễn phí giữ đơn; thu hồi riêng trả phí / toàn bộ thì bỏ", () => {
    const mua = [sk("GRANTED", "FREE_GRANT"), sk("GRANTED", "PURCHASE", "o1")];
    expect(donCuaKyQuyen(mua)).toBe("o1");
    expect(donCuaKyQuyen([sk("GRANTED", "PURCHASE", "o1"), sk("GRANTED", "FREE_GRANT")])).toBe("o1"); // quản trị tặng thêm sau khi mua
    expect(donCuaKyQuyen([...mua, sk("REVOKED", "FREE_GRANT")])).toBe("o1");
    expect(donCuaKyQuyen([...mua, sk("REVOKED", "PURCHASE")])).toBeNull();
    expect(donCuaKyQuyen([...mua, sk("REVOKED", null)])).toBeNull();
    expect(donCuaKyQuyen([...mua, sk("REVOKED", "PURCHASE"), sk("GRANTED", "PURCHASE", "o2")])).toBe("o2");
  });
});

describe("[M8-HAN] sắp hết hạn", () => {
  const k = (conLaiNgay: number | null, o: { trangThai?: string; hetHan?: Date | null } = {}) => ({ trangThai: o.trangThai ?? "CON_HAN", hetHan: o.hetHan === undefined ? new Date() : o.hetHan, conLaiNgay });
  it("[M8-HAN-01] ≤ ngưỡng ⇒ true; trọn đời / đã hết hạn ⇒ false", () => {
    expect(laSapHetHan(k(7), 7)).toBe(true);
    expect(laSapHetHan(k(8), 7)).toBe(false);
    expect(laSapHetHan(k(null, { hetHan: null }), 7)).toBe(false);
    expect(laSapHetHan(k(0, { trangThai: "HET_HAN" }), 7)).toBe(false);
  });
});

describe("[M8-NHAN] nhãn chương trình · chặng của buổi", () => {
  it("[M8-NHAN-01] có học phần ⇒ «chương trình · học phần»; không học phần ⇒ chỉ chương trình", () => {
    expect(nhanChuongTrinh("Sata 3", { order: 7, moduleCode: "HP1", moduleName: "Học phần 1" }).nhan).toBe("Sata 3 · Học phần 1");
    expect(nhanChuongTrinh("Sata 8", { order: 2, moduleCode: null, moduleName: "  " })).toMatchObject({ nhan: "Sata 8", tenHocPhan: null, thuTuBai: 2 });
  });
});

describe("[M8-TL] phân loại tệp tài liệu bài tập và origin được phép", () => {
  const GOC = "https://cdn.test.invalid";
  it("[M8-TL-01] khoá học liệu trong kho mình (URL gốc cấu hình hoặc khoá trần) ⇒ ký; địa chỉ ngoài ⇒ NGOAI", () => {
    expect(phanLoaiTepBaiTap(`${GOC}/uploads/documents/a.pdf`, GOC)).toEqual({ loai: "KHOA", khoa: "uploads/documents/a.pdf" });
    for (const k of ["uploads/images/a.png", "uploads/videos/a.mp4", "uploads/audio/a.mp3"]) expect(phanLoaiTepBaiTap(k, GOC)).toEqual({ loai: "KHOA", khoa: k });
    for (const u of ["https://la.example/a.pdf", "http://cdn.test.invalid.la.example/a.pdf", "//la.example/a.pdf", `${GOC}.la.example/uploads/documents/a.pdf`]) expect(phanLoaiTepBaiTap(u, GOC), u).toEqual({ loai: "NGOAI" });
  });
  it("[M8-TL-02] 🔴 CHỈ thư mục học liệu được ký: bài nộp học viên, vùng riêng, khoá lạ, scheme lạ, đường leo thư mục ⇒ CAM", () => {
    expect(THU_MUC_TAI_LIEU).toEqual(["uploads/documents/", "uploads/images/", "uploads/videos/", "uploads/audio/"]);
    for (const u of [`${GOC}/uploads/submissions/2026/11/bai.pdf`, "uploads/archives/goi.zip", "uploads/documentsx/a.pdf", "uploads/a.pdf", "documents/a.pdf", `${GOC}/online/video/a/b/c.mp4`, "online/cn/phoi.png", "Uploads/documents/a.pdf", "scorm/a/index.html", "mobile/bai-nop/x.pdf", "exam-img/a.png", "private:exam-img/a.png", "javascript:alert(1)", "data:text/html,x", `${GOC}/uploads/documents/../submissions/a.pdf`, "uploads/documents\\..\\a.pdf", "uploads/documents/a.pdf?x=1", `${GOC}/`])
      expect(phanLoaiTepBaiTap(u, GOC), u).toEqual({ loai: "CAM" });
  });
  it("[M8-TL-03] origin suy từ CẤU HÌNH: endpoint ghi đè hoặc R2 của tài khoản; thiếu cấu hình ⇒ rỗng (fail-closed)", () => {
    expect(originTaiLieuChoPhep({ R2_ENDPOINT_URL: "http://127.0.0.1:9199/" })).toEqual(["http://127.0.0.1:9199"]);
    expect(originTaiLieuChoPhep({ R2_ACCOUNT_ID: "tk", R2_BUCKET_NAME: "kho" })).toEqual(["https://kho.tk.r2.cloudflarestorage.com", "https://tk.r2.cloudflarestorage.com"]);
    expect(originTaiLieuChoPhep({ R2_ACCOUNT_ID: "tk" })).toEqual([]);
    expect(originTaiLieuChoPhep({ R2_ENDPOINT_URL: "khong-phai-url" })).toEqual([]);
  });
});

describe("[M8-TL-KY] origin cho phép khớp URL do BỘ KÝ THẬT sinh ra (ký ngoại tuyến, khoá giả, không gọi mạng)", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });
  const kyThat = async (env: Record<string, string>) => {
    vi.resetModules(); // `getR2Client` nhớ client đã dựng
    for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v);
    const { signedMediaUrl } = await import("@/lib/storage/signed-url");
    return new URL(await signedMediaUrl("uploads/documents/a b.pdf", 300));
  };
  const NEN = { R2_ACCOUNT_ID: "taikhoangia", R2_ACCESS_KEY_ID: "khoa-gia", R2_SECRET_ACCESS_KEY: "bi-mat-gia", R2_BUCKET_NAME: "kho-hoc-lieu", R2_PUBLIC_URL: "https://cdn.test.invalid" };

  it("[M8-TL-KY-01] cấu hình kiểu thật (không ghi đè endpoint): origin của URL ký NẰM TRONG danh sách", async () => {
    const url = await kyThat({ ...NEN, R2_ENDPOINT_URL: "" });
    expect(originTaiLieuChoPhep(process.env)).toContain(url.origin);
    expect(url.protocol).toBe("https:");
    expect(url.searchParams.get("X-Amz-Expires")).toBe("300");
  });
  it("[M8-TL-KY-02] có R2_ENDPOINT_URL: origin của URL ký đúng là origin ghi đè", async () => {
    const url = await kyThat({ ...NEN, R2_ENDPOINT_URL: "http://127.0.0.1:9199" });
    expect(originTaiLieuChoPhep(process.env)).toEqual([url.origin]);
  });
});

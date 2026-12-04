// @vitest-environment node
/**
 * [LDC-*] MOBILE-6 · BE-5 — MÃ LÝ DO CON của `MA_KHONG_DUNG_DUOC` (mua khoá Online). Đây là HỢP ĐỒNG với app: app chọn câu theo mã này, nên bảng bị ghim nguyên văn.
 * Chỉ CỘNG THÊM: không đổi luật (`lyDoKhongDung`), không đổi mã lỗi cũ, không đổi câu `thongBao`. Ca chạy thật trên DB: `[OKM-DB-05..06]` (tests/elearning/online-checkout-db.test.ts).
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import { NHAN_LY_DO_LOAI, lyDoKhongDung, type BoiCanhDong, type LyDoLoai, type MaApDung } from "@/lib/khuyen-mai/ap-vao-don";

import { MA_LY_DO_CON_MA_GIAM } from "./tao-don";

const doc = (p: string) => readFileSync(resolve(process.cwd(), p), "utf8").replace(/\r\n/g, "\n");

const MA_TOT: MaApDung = {
  voucherId: "v",
  ma: "MA",
  maVanBan: "VB",
  tenChuongTrinh: "CT",
  uuDai: "ưu đãi",
  dieuKien: null,
  ghiChu: null,
  kieu: "PERCENT",
  phanTram: 10,
  soTien: null,
  giamToiDa: null,
  donToiThieu: 0,
  khoaHoc: [],
  kenh: "ONLINE",
  khoaOnline: [],
  coSo: [],
  hieuLuc: { validFrom: new Date("2026-01-01"), validUntil: new Date("2027-12-31"), revokedAt: null },
  dangBat: true,
  conLuot: true,
};
const DONG: BoiCanhDong = { kenh: "ONLINE", courseId: "k1", phamViCoSo: [], ngay: "2026-11-29", tamTinhDong: 500_000 };

/** Mỗi loại lý do: một đầu vào làm ĐÚNG hàm luật trả ra loại đó. `Record<LyDoLoai, …>` ⇒ thêm loại mới mà quên ca là lỗi biên dịch. */
const CA: Record<LyDoLoai, { ma: Partial<MaApDung>; dong?: Partial<BoiCanhDong> }> = {
  tat: { ma: { dangBat: false } },
  het_luot: { ma: { conLuot: false } },
  ngoai_hieu_luc: { ma: { hieuLuc: { validFrom: new Date("2025-01-01"), validUntil: new Date("2025-12-31"), revokedAt: null } } },
  sai_kenh: { ma: { kenh: "OFFLINE" } },
  ngoai_co_so: { ma: { kenh: "OFFLINE", coSo: ["CS1"] }, dong: { kenh: "OFFLINE", phamViCoSo: ["CS2"] } },
  ngoai_khoa: { ma: { khoaOnline: ["k-khac"] } },
  duoi_san_don: { ma: { donToiThieu: 900_000 } },
};

describe("[LDC] mã lý do con của MA_KHONG_DUNG_DUOC", () => {
  it("[LDC-01] 🔴 bảng ổn định: đủ 7 loại của `lyDoKhongDung`, nguyên văn từng mã (đổi/xoá một dòng là vỡ app)", () => {
    expect(MA_LY_DO_CON_MA_GIAM).toEqual({
      tat: "MA_GIAM_DA_TAT",
      het_luot: "MA_GIAM_HET_LUOT",
      ngoai_hieu_luc: "MA_GIAM_NGOAI_HIEU_LUC",
      sai_kenh: "MA_GIAM_SAI_KENH",
      ngoai_co_so: "MA_GIAM_NGOAI_CO_SO",
      ngoai_khoa: "MA_GIAM_NGOAI_KHOA",
      duoi_san_don: "MA_GIAM_DUOI_SAN_DON",
    });
    expect(Object.keys(MA_LY_DO_CON_MA_GIAM).sort()).toEqual(Object.keys(NHAN_LY_DO_LOAI).sort());
  });

  it("[LDC-02] 🔴 từng loại đi qua ĐÚNG hàm luật rồi mới ánh xạ ⇒ mỗi loại một mã riêng; đối chứng: đầu vào tốt thì không có lý do", () => {
    expect(lyDoKhongDung(MA_TOT, DONG)).toBeNull();
    const ra = (Object.keys(CA) as LyDoLoai[]).map((loai) => {
      const ly = lyDoKhongDung({ ...MA_TOT, ...CA[loai].ma }, { ...DONG, ...CA[loai].dong });
      expect([loai, ly]).toEqual([loai, loai]);
      return MA_LY_DO_CON_MA_GIAM[ly!];
    });
    expect(new Set(ra).size).toBe(7);
  });

  it("[LDC-03] 🔴 mã con KHÔNG trùng bất kỳ `error.code` chính thức nào (vd `HET_LUOT` đã là code của bài thi)", () => {
    const codes = new Set(doc("lib/mobile-api/xac-thuc/dich-vu.ts").match(/"[A-Z][A-Z0-9_]+"/g)?.map((x) => x.slice(1, -1)) ?? []);
    expect(codes.has("HET_LUOT"), "đối chứng: phép đọc code thật sự có dữ liệu").toBe(true);
    expect(codes.has("MA_KHONG_DUNG_DUOC")).toBe(true);
    for (const m of Object.values(MA_LY_DO_CON_MA_GIAM)) expect(codes.has(m), `${m} trùng code chính thức`).toBe(false);
  });

  it("[LDC-04] 🔴 lưới nguồn: lõi chỉ phát MA_KHONG_DUNG_DUOC ở MỘT chỗ, và chỗ đó kèm mã con; câu `thongBao` giữ nguyên khuôn cũ", () => {
    const src = doc("lib/online-checkout/tao-don.ts").split("\n").filter((d) => !/^\s*(\/\/|\/\*|\*)/.test(d)).join("\n");
    const phat = src.split("\n").filter((d) => /loi\("MA_KHONG_DUNG_DUOC"/.test(d));
    expect(phat.length).toBe(1);
    expect(phat[0]).toContain("`Dòng ${i + 1}: ${m.ma} — ${NHAN_LY_DO_LOAI[ly]}`");
    expect(phat[0]).toContain("maChiTiet: MA_LY_DO_CON_MA_GIAM[ly]");
  });

  // CI gương không chạy `tests/mobile-api/online-p2-ma-giam-gia.spec.ts` ⇒ lớp HTTP phải được canh ở đây (bài học R-2).
  it("[LDC-05] 🔴 lưới nguồn lớp HTTP + giỏ: MỌI chỗ dựng lỗi từ kết quả lõi đều chuyển tiếp `r.maChiTiet` (xem trước · tạo đơn · giỏ), giỏ giữ nó ở dòng và ở lỗi đặt hàng", () => {
    const dem = (tep: string, re: RegExp) => (doc(tep).match(re) ?? []).length;
    for (const [tep, soCho] of [["lib/mobile-api/dich-vu/online-mua.ts", 2], ["lib/mobile-api/dich-vu/online-gio.ts", 1]] as const) {
      const tatCa = dem(tep, /new LoiApiMobile\(r\.ma as never, status, r\.thongBao/g);
      const coCon = dem(tep, /new LoiApiMobile\(r\.ma as never, status, r\.thongBao, undefined, r\.maChiTiet\)/g);
      expect([tep, tatCa, coCon]).toEqual([tep, soCho, soCho]);
    }
    expect(dem("lib/online-checkout/gio-hang-luu.ts", /trangThai: "KHONG_MUA_DUOC", ma: r\.ma, thongBao: r\.thongBao, \.\.\.\(r\.maChiTiet \? \{ maChiTiet: r\.maChiTiet \} : \{\}\)/g)).toBe(1);
    expect(dem("lib/online-checkout/gio-hang-luu.ts", /\.\.\.loiGio\(r\.ma, r\.thongBao, r\.viTri\), \.\.\.\(r\.maChiTiet \? \{ maChiTiet: r\.maChiTiet \} : \{\}\)/g)).toBe(1);
  });
});

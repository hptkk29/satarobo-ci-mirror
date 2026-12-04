import { describe, expect, it } from "vitest";

import { suyTinhTrangGiaoDich, type BangChungGiaoDich } from "./tinh-trang-thanh-toan";

const nen: BangChungGiaoDich = { daHuy: false, tongTien: 500_000, daThuGop: 0, daThuRong: 0, coDongCapQuyenCanNhanVien: false, soGiaoDichChuaKhopHet: 0, coHocCuCanNhanVien: false, giuHang: null, tienChoDoiSoatDonHuy: 0 };
const suy = (o: Partial<BangChungGiaoDich>) => suyTinhTrangGiaoDich({ ...nen, ...o });
const HAN = new Date("2026-11-28T01:00:00.000Z");

describe("[TTGD] PL-TT-Loi — tình trạng giao dịch chỉ suy từ sự kiện đã ghi", () => {
  it("[TTGD-01] chưa trả / trả một phần ⇒ PENDING, không phải thất bại", () => {
    expect(suy({}).ma).toBe("PENDING");
    expect(suy({ daThuGop: 100_000, daThuRong: 100_000 }).ma).toBe("PENDING");
  });

  it("[TTGD-02] FAILED không bao giờ được phát ra, với MỌI tổ hợp bằng chứng; luôn nói rõ vì sao", () => {
    const tien = [0, 100_000, 500_000, 900_000];
    for (const daHuy of [false, true])
      for (const daThuGop of tien)
        for (const daThuRong of tien)
          for (const co of [false, true])
            for (const giuHang of [null, { hetHan: true, hanGiuLuc: HAN }, { hetHan: false, hanGiuLuc: HAN }]) {
              const r = suy({ daHuy, daThuGop, daThuRong, coDongCapQuyenCanNhanVien: co, giuHang });
              expect(r.ma).not.toBe("FAILED");
              expect(r.khongSuyDuoc).toEqual([{ ma: "FAILED", lyDo: "CHUA_CO_NGUON_SU_KIEN_THAT_BAI" }]);
            }
  });

  it("[TTGD-03] EXPIRED_INSTRUCTION chỉ khi hạn giữ hàng ĐÃ GHI đã qua và chưa nhận đồng nào; đơn không giữ hàng không bao giờ hết hạn", () => {
    expect(suy({ giuHang: { hetHan: true, hanGiuLuc: HAN } })).toMatchObject({ ma: "EXPIRED_INSTRUCTION", nguon: ["GIU_HANG_HET_HAN"], hetHanLuc: HAN.toISOString() });
    expect(suy({ giuHang: { hetHan: false, hanGiuLuc: HAN } })).toMatchObject({ ma: "PENDING", hetHanLuc: null });
    expect(suy({ giuHang: { hetHan: true, hanGiuLuc: HAN }, daThuGop: 1, daThuRong: 1 }).ma).toBe("PENDING");
    expect(suy({ giuHang: null }).ma).toBe("PENDING");
  });

  it("[TTGD-04] mỗi nguồn bất thường tự nó đủ ⇒ RECONCILIATION_REQUIRED, ưu tiên hơn hết hạn giữ hàng", () => {
    expect(suy({ coDongCapQuyenCanNhanVien: true }).nguon).toEqual(["CAP_QUYEN_CAN_NHAN_VIEN"]);
    expect(suy({ daHuy: true, daThuGop: 100_000, daThuRong: 100_000 }).nguon).toEqual(["DON_HUY_CON_TIEN"]);
    expect(suy({ daThuGop: 600_000, daThuRong: 600_000 }).nguon).toEqual(["THU_VUOT_TONG_DON"]);
    expect(suy({ soGiaoDichChuaKhopHet: 1 }).nguon).toEqual(["GIAO_DICH_CHUA_KHOP_HET"]);
    expect(suy({ coHocCuCanNhanVien: true, giuHang: { hetHan: true, hanGiuLuc: HAN } })).toMatchObject({ ma: "RECONCILIATION_REQUIRED", nguon: ["HOC_CU_CAN_NHAN_VIEN"], hetHanLuc: null });
  });

  it("[TTGD-06] đơn huỷ có tiền CHỜ đối soát (chưa ghi sổ) ⇒ cùng nguồn DON_HUY_CON_TIEN; đã vừa ghi sổ vừa còn chờ ⇒ báo một lần", () => {
    expect(suy({ daHuy: true, tienChoDoiSoatDonHuy: 500_000 })).toMatchObject({ ma: "RECONCILIATION_REQUIRED", nguon: ["DON_HUY_CON_TIEN"] });
    expect(suy({ daHuy: true, daThuGop: 1, daThuRong: 1, tienChoDoiSoatDonHuy: 1 }).nguon).toEqual(["DON_HUY_CON_TIEN"]);
    expect(suy({ daHuy: false, tienChoDoiSoatDonHuy: 500_000 }).ma).toBe("PENDING");
  });

  it("[TTGD-05] thu đủ, đơn huỷ không giữ tiền, đơn đã hoàn hết ⇒ không báo gì (không lùi về «còn phải thu»)", () => {
    expect(suy({ daThuGop: 500_000, daThuRong: 500_000 }).ma).toBeNull();
    expect(suy({ daHuy: true }).ma).toBeNull();
    expect(suy({ daThuGop: 500_000, daThuRong: 0 }).ma).toBeNull();
  });
});

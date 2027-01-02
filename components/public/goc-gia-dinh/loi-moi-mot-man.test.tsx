// @vitest-environment jsdom
/** [LMM-*] Mỗi màn kết quả đúng MỘT lời mời tài khoản, ở mọi trạng thái nhận quà. Dựng khối THẬT (không giả phiếu), chỉ giả mạng. DISC: `hanh-trinh-v2.test.tsx`. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import { datAnLoiMoi } from "@/components/public/suc-khoe/an-loi-moi";
import { KhoiQuyenLoi } from "@/components/public/suc-khoe/v2/khoi-quyen-loi";
import { KhoiNhanTaiLieuTuSach } from "@/components/public/tu-sach/v2/khoi-nhan-tai-lieu";
import type { NguonQua } from "@/lib/goc-gia-dinh/hop-dong";
import { NGUOI_DUNG_TRONG, type NguoiDung } from "@/lib/goc-gia-dinh/phien-nguoi-dung-hop-dong";
import { boQuaDangBat } from "@/lib/goc-gia-dinh/qua/catalog";
import type { TaiKhoanTrang } from "@/lib/goc-gia-dinh/tai-khoan-trang";
import { KhoiTaiKhoanGiaDinh } from "./khoi-tai-khoan-gia-dinh";
import { CungCapTaiKhoan } from "./tai-khoan-context";
import { DanhDauGocGiaDinhV2, DanhDauKhachChuaDangNhap } from "./tin-hieu-v2";

const KHACH: TaiKhoanTrang = { kieu: "khach", google: null, email: true };
const PH: TaiKhoanTrang = { kieu: "phu-huynh", daCo: [], conThe: false };
const trangThai = (nguon: NguonQua): [string, NguoiDung][] => [
  ["phiếu SĐT", { ...NGUOI_DUNG_TRONG, boQuaDaNhan: [] }],
  ["có phiên SĐT", { ...NGUOI_DUNG_TRONG, boQuaDaNhan: [], daCoSdt: true }],
  ["đã ghi nhận", { ...NGUOI_DUNG_TRONG, boQuaDaNhan: [nguon], daCoSdt: true }],
];
const MAN: Record<"suc-khoe" | "tu-sach", React.ReactNode> = {
  "suc-khoe": (
    <>
      <KhoiQuyenLoi boQua={boQuaDangBat("suc-khoe")!} nguoiLon={false} phan="nhan" />
      <KhoiQuyenLoi boQua={boQuaDangBat("suc-khoe")!} nguoiLon={false} phan="kham-pha" />
    </>
  ),
  "tu-sach": (
    <>
      <KhoiNhanTaiLieuTuSach boQua={boQuaDangBat("tu-sach")!} nguCanh="sau-tro-choi" />
      <KhoiTaiKhoanGiaDinh />
    </>
  ),
};
let nguoiDung: NguoiDung;
async function dung(man: React.ReactNode, tk: TaiKhoanTrang | null) {
  render(
    <CungCapTaiKhoan giaTri={tk}>
      <DanhDauGocGiaDinhV2 />
      {/* Luôn phát, kể cả ca phụ huynh: layout giữ nguyên khi chuyển trang nên tín hiệu «khách» có thể đã cũ; trạng thái máy chủ phải thắng. */}
      <DanhDauKhachChuaDangNhap />
      {man}
    </CungCapTaiKhoan>,
  );
  await act(async () => void (await new Promise((r) => setTimeout(r, 0))));
}
/** `vao-cong` = nút Google chung; từ 30/12/2026 đường khách của Tủ sách dùng nó thay phiếu số điện thoại, nên nó CHÍNH LÀ lời mời. */
const moi = () => ["moi-tai-khoan", "tao-tk-cta", "khoi-tai-khoan-gia-dinh", "vao-cong"].reduce((n, id) => n + screen.queryAllByTestId(id).length, 0);

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, status: 200, json: async () => nguoiDung }) as Response));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe.each(["suc-khoe", "tu-sach"] as const)("[LMM-01] %s", (nguon) => {
  it.each(trangThai(nguon))("khách · %s ⇒ đúng một lời mời, là lời mời mới", async (t, nd) => {
    nguoiDung = nd;
    await dung(MAN[nguon], KHACH);
    expect(moi()).toBe(1);
    expect(screen.getByTestId(nguon === "tu-sach" && t === "phiếu SĐT" ? "vao-cong" : "moi-tai-khoan")).toBeTruthy();
  });
  it.each(trangThai(nguon))("phụ huynh đang đăng nhập · %s ⇒ không mời", async (_t, nd) => {
    nguoiDung = nd;
    await dung(MAN[nguon], PH);
    expect(moi()).toBe(0);
  });
  it("máy còn mốc ẩn lời mời 24 giờ (OD-06) ⇒ không mời", async () => {
    nguoiDung = trangThai(nguon)[0]![1];
    datAnLoiMoi();
    await dung(MAN[nguon], KHACH);
    expect(moi()).toBe(0);
  });
});

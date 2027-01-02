/** Lưu phường/xã trong Cổng để tải sách không phải là đồng ý tư vấn (Owner 27/12/2026). */
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ user: vi.fn(), lead: vi.fn(), tao: vi.fn(), boSung: vi.fn(), v2: vi.fn() }));
// Bộ này chỉ kiểm việc lưu phường/xã; danh sách người nhà kéo theo phiên đăng nhập, đã có ca riêng trên DB thật (nguoi-nha-chung).
vi.mock("@/lib/portal/nguoi-nha-may-chu", () => ({ docNguoiNha: vi.fn(async () => []) }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ db: { user: { findUnique: m.user }, lead: { findFirst: m.lead } } }));
vi.mock("@/lib/cong-thong-tin/tao-lead", () => ({ taoLeadTuCong: m.tao, boSungDiaChiLead: m.boSung }));
vi.mock("@/lib/goc-gia-dinh/server/qua-tai-khoan-doc", () => ({ boQuaCuaTaiKhoan: vi.fn() }));
vi.mock("@/lib/portal/kho-qua/danh-sach", () => ({ dungKhoQua: vi.fn() }));
vi.mock("@/lib/portal/kho-qua/quyen", () => ({ boQuaTrongKho: vi.fn(), docQuyenKhoQua: vi.fn() }));
vi.mock("@/lib/flags", async (goc) => ({ ...(await goc<typeof import("@/lib/flags")>()), isGocGiaDinhV2Enabled: m.v2 }));

import { danhSachPhuongCuaTinh, idTinhTheoTen, TP_MAC_DINH } from "@/lib/lead/phuong-xa";
import { luuPhuongPhuHuynh } from "./tu-sach";

const phuong = danhSachPhuongCuaTinh(idTinhTheoTen(TP_MAC_DINH)!)[0]!;

beforeEach(() => {
  m.user.mockReset().mockResolvedValue({ name: "Phụ huynh Thử", phone: "0900000001" });
  m.lead.mockReset().mockResolvedValue(null);
  m.tao.mockReset().mockResolvedValue({ leadId: "l1", laLeadMoi: true });
  m.boSung.mockReset().mockResolvedValue(undefined);
});

describe("[PTS-DY-01] phường/xã trong Cổng khi chưa có hồ sơ", () => {
  it("cờ V2 bật ⇒ hồ sơ mức tài liệu: không tư vấn, không nhận tin", async () => {
    m.v2.mockReturnValue(true);
    expect(await luuPhuongPhuHuynh("u1", phuong)).toEqual({ ok: true });
    expect(m.tao).toHaveBeenCalledTimes(1);
    expect(m.tao.mock.calls[0]![3]).toEqual({ nhanTin: false, tuVan: false, nguon: "tu-sach", boQua: null, vanBan: null });
  });
  it("cờ V2 tắt ⇒ đường cũ, không truyền luật đồng ý", async () => {
    m.v2.mockReturnValue(false);
    await luuPhuongPhuHuynh("u1", phuong);
    expect(m.tao.mock.calls[0]![3]).toBeUndefined();
  });
  it("đã có hồ sơ ⇒ chỉ bổ sung địa chỉ, không tạo lead", async () => {
    m.v2.mockReturnValue(true);
    m.lead.mockResolvedValue({ id: "cu" });
    await luuPhuongPhuHuynh("u1", phuong);
    expect(m.boSung).toHaveBeenCalledTimes(1);
    expect(m.tao).not.toHaveBeenCalled();
  });
});

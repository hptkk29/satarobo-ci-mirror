// @vitest-environment node
// [NQTN] Tiếp nhận form /nhuong-quyen (Owner 10/12/2026: TÁCH khỏi Lead). DB giả — kiểm đường ghi, KHÔNG chạm Lead, idempotent, gộp lần gửi lại.
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  co: "lien-he,nhuong-quyen" as string | undefined,
  rl: { success: true },
  exec: vi.fn(),
  pFindUnique: vi.fn(),
  pFindFirst: vi.fn(),
  pCreate: vi.fn(),
  pUpdate: vi.fn(),
  lFindFirst: vi.fn(),
  lCreate: vi.fn(),
  lead: vi.fn(),
  tx: 0,
}));

vi.mock("@/lib/rate-limit", () => ({ rateLimit: vi.fn(async () => m.rl) }));
vi.mock("@/lib/flags", () => ({ danhSachRouteV3: () => m.co }));
vi.mock("@/lib/db", () => {
  const tx = {
    $executeRaw: m.exec,
    franchiseProspect: { findUnique: m.pFindUnique, findFirst: m.pFindFirst, create: m.pCreate, update: m.pUpdate },
    franchiseProspectLog: { findFirst: m.lFindFirst, create: m.lCreate },
    lead: new Proxy({}, { get: () => m.lead }),
  };
  return { db: { $transaction: async (f: (t: typeof tx) => unknown) => (m.tx++, f(tx)), lead: tx.lead } };
});

import { tiepNhanHoSoNhuongQuyen } from "./tiep-nhan";

const HOP_LE = { hoTen: "Tran Van Dau", sdt: "0905 123 456", tinh: "Đà Nẵng", website: "", dongY: true, eventId: "nq-1700000000000-abc", timeOnPage: 30, nguonChiTiet: { utm_source: "fb", aff: "x" } };

beforeEach(() => {
  m.co = "lien-he,nhuong-quyen";
  m.rl = { success: true };
  m.tx = 0;
  for (const f of [m.exec, m.pFindUnique, m.pFindFirst, m.pCreate, m.pUpdate, m.lFindFirst, m.lCreate, m.lead]) f.mockReset();
  m.pFindUnique.mockResolvedValue(null);
  m.pFindFirst.mockResolvedValue(null);
  m.lFindFirst.mockResolvedValue(null);
  m.pCreate.mockResolvedValue({ id: "hs1" });
});

describe("[NQTN] tiếp nhận hồ sơ nhượng quyền", () => {
  it("[NQTN-01] hợp lệ, SĐT mới ⇒ tạo hồ sơ MOI (SĐT chuẩn, đồng ý + phiên bản, nguồn lọc) + nhật ký TAO; khoá advisory theo SĐT; KHÔNG chạm Lead", async () => {
    const r = await tiepNhanHoSoNhuongQuyen(HOP_LE, "1.2.3.4");
    expect(r).toEqual({ ketQua: { ok: true }, cach: "tao-moi" });
    expect(m.exec).toHaveBeenCalledTimes(1);
    const d = m.pCreate.mock.calls[0]![0].data;
    expect(d).toMatchObject({ hoTen: "Tran Van Dau", phone: "84905123456", tinh: "Đà Nẵng", nguon: "nhuong-quyen", eventId: HOP_LE.eventId, dongYPhienBan: "csbm-bct-2026" });
    expect(d.dongYLuc).toBeInstanceOf(Date);
    expect(d.nguonChiTiet).toEqual({ utm_source: "fb" });
    expect(m.lCreate.mock.calls[0]![0].data).toMatchObject({ prospectId: "hs1", loai: "TAO", denGiaiDoan: "MOI" });
    expect(m.lead).not.toHaveBeenCalled();
  });

  it("[NQTN-02] cùng SĐT còn hồ sơ MỞ ⇒ KHÔNG tạo hồ sơ mới: tăng số lần gửi + nhật ký GUI_LAI GIỮ dữ liệu vừa gửi (tên / tỉnh)", async () => {
    m.pFindFirst.mockResolvedValue({ id: "cu" });
    const r = await tiepNhanHoSoNhuongQuyen({ ...HOP_LE, hoTen: "Ten Moi", tinh: "Huế" }, "1.2.3.4");
    expect(r.cach).toBe("gui-lai");
    expect(m.pCreate).not.toHaveBeenCalled();
    expect(m.pFindFirst.mock.calls[0]![0].where).toMatchObject({ phone: "84905123456", deletedAt: null, stage: { notIn: ["DA_KY", "TU_CHOI"] } });
    expect(m.pUpdate.mock.calls[0]![0]).toMatchObject({ where: { id: "cu" }, data: { soLanGui: { increment: 1 } } });
    expect(m.lCreate.mock.calls[0]![0].data).toMatchObject({ prospectId: "cu", loai: "GUI_LAI", duLieu: { hoTen: "Ten Moi", tinh: "Huế", eventId: HOP_LE.eventId } });
  });

  it("[NQTN-02b] gửi lại kèm lịch hẹn ⇒ hồ sơ đang mở nhận ngày + khung giờ mới", async () => {
    m.pFindFirst.mockResolvedValue({ id: "cu" });
    const mai = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10);
    await tiepNhanHoSoNhuongQuyen({ ...HOP_LE, ngayGap: mai, khungGio: "chieu" }, null);
    expect(m.pUpdate.mock.calls[0]![0].data).toMatchObject({ ngayGap: new Date(`${mai}T00:00:00Z`), khungGio: "chieu" });
  });

  it("[NQTN-03] cùng eventId (bấm hai lần / mạng gửi lại) ⇒ không ghi gì thêm", async () => {
    m.pFindUnique.mockResolvedValue({ id: "hs1" });
    expect((await tiepNhanHoSoNhuongQuyen(HOP_LE, null)).cach).toBe("trung-event");
    m.pFindUnique.mockResolvedValue(null);
    m.lFindFirst.mockResolvedValue({ id: "log1" });
    expect((await tiepNhanHoSoNhuongQuyen(HOP_LE, null)).cach).toBe("trung-event");
    expect(m.pCreate).not.toHaveBeenCalled();
    expect(m.pUpdate).not.toHaveBeenCalled();
    expect(m.lCreate).not.toHaveBeenCalled();
  });

  it.each([
    ["honeypot điền", { ...HOP_LE, website: "https://spam.example" }, "bo-qua-bot"],
    ["gửi quá nhanh (< 3 giây)", { ...HOP_LE, timeOnPage: 1 }, "bo-qua-bot"],
  ])("[NQTN-04] %s ⇒ trả ok LẶNG LẼ, không mở giao dịch", async (_t, input, cach) => {
    const r = await tiepNhanHoSoNhuongQuyen(input, "1.2.3.4");
    expect(r).toEqual({ ketQua: { ok: true }, cach });
    expect(m.tx).toBe(0);
  });

  it("[NQTN-05] vượt trần theo IP ⇒ ok:FALSE kèm lời mời thử lại (người thật không được thấy «cảm ơn» rồi mất hồ sơ), không ghi", async () => {
    m.rl = { success: false };
    expect(await tiepNhanHoSoNhuongQuyen(HOP_LE, "1.2.3.4")).toEqual({ ketQua: { ok: false, error: expect.stringContaining("thử lại") }, cach: "vuot-tran" });
    expect(m.tx).toBe(0);
  });

  it.each([["vắng", undefined], ["rỗng", ""], ["chỉ trang khác", "lien-he,khoa-hoc"]])(
    "[NQTN-07] cờ route V3 %s (trang /nhuong-quyen 404) ⇒ cửa ghi ĐÓNG: ok:false, không mở giao dịch, không tính trần",
    async (_t, co) => {
      m.co = co;
      const r = await tiepNhanHoSoNhuongQuyen(HOP_LE, "1.2.3.4");
      expect(r).toEqual({ ketQua: { ok: false, error: expect.any(String) }, cach: "dong-cua" });
      expect(m.tx).toBe(0);
    },
  );

  it.each([
    ["chưa đồng ý", { ...HOP_LE, dongY: false }],
    ["SĐT cố định", { ...HOP_LE, sdt: "02363123456" }],
    ["khoá lạ (giả hợp đồng /api/leads)", { ...HOP_LE, source: "nhuong-quyen" }],
    ["không phải object", "chuoi"],
  ])("[NQTN-06] %s ⇒ ok:false kèm câu dễ hiểu, không ghi", async (_t, input) => {
    const r = await tiepNhanHoSoNhuongQuyen(input, null);
    expect(r.ketQua.ok).toBe(false);
    expect(r.cach).toBe("sai-du-lieu");
    expect(m.tx).toBe(0);
  });
});

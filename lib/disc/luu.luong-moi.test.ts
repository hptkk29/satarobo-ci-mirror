/**
 * [PP-LUU-*] LUỒNG MỚI của `luuKetQuaDisc`: hồ sơ rút gọn (vai + bậc học, KHÔNG họ tên, KHÔNG năm sinh), SĐT từ PHIÊN, lead đã có từ bước 1.
 * Dữ liệu GIẢ; store bằng bộ nhớ. Đường cũ có test riêng ở `luu.test.ts` (không đổi).
 */
import { describe, expect, it, vi } from "vitest";
import { luuKetQuaDisc, type BanGhi, type CongCrm, type DiscStore, type KetQuaGuiEmail, type LuuDeps, type PhienLuu } from "./luu";
import type { DiscEngine } from "./engine";

const NOW = new Date("2026-12-02T03:00:00Z");
const KHOA = "k".repeat(32);

type GoiTao = Parameters<DiscStore["taoHoacLayTheoKhoa"]>[0];
function taoStore() {
  const dong = new Map<string, BanGhi & { idem: string }>();
  let dem = 0;
  const taoHoacLay = vi.fn(async (d: GoiTao) => {
    const co = dong.get(d.idempotencyKey);
    if (co) return { ban: co, taoMoi: false };
    const ban = {
      id: `s${++dem}`,
      idem: d.idempotencyKey,
      phoneKey: d.phoneKey,
      emailStatus: d.emailStatus,
      emailTo: d.emailTo,
      claimStatus: "PENDING_CLAIM" as const,
      payloadHash: d.payloadHash,
      deletedAt: null,
      retainUntil: d.retainUntil,
    };
    dong.set(d.idempotencyKey, ban);
    return { ban, taoMoi: true };
  });
  const store: DiscStore = {
    taoHoacLayTheoKhoa: taoHoacLay,
    xoayTokenTai: vi.fn(async () => true),
    demTheoPhone: vi.fn(async () => ({ theoCap: 0, theoPhone: 0 })),
  };
  return { store, taoHoacLay };
}

/** Engine GIẢ ghi lại đầu vào chọn bộ đề; bộ đề theo vai. */
function engineGia() {
  const chon = vi.fn(({ vai }: { vai: "PH" | "HS" }) => ({ ma: vai === "PH" ? "PH" : "TH", phienBan: "g", doiTuong: vai === "PH" ? ("PH" as const) : ("TH" as const), nguoiLonTraLoiHo: false, cauHoi: [] }));
  const e: DiscEngine = {
    phienBan: "engine-GIA",
    chonBoDe: chon,
    layBoDe: () => null,
    cham: (ma, tl) => ({
      ok: true,
      ketQua: { diem: { D: Object.values(tl).reduce((a, b) => a + b, 0), I: 1, S: 2, C: 3 }, maBoDe: ma, phienBanBoDe: "g", canhBao: ["BAM_BUA", "MOT_COT"], xepHang: ["D", "I", "S", "C"] },
    }),
  };
  return { e, chon };
}

const emailOk = vi.fn(async (): Promise<KetQuaGuiEmail> => ({ ok: true }));
function deps(store: DiscStore, them: Partial<LuuDeps> = {}) {
  const crm = vi.fn(async () => ({ leadId: "KHONG-DUOC-GOI" })) as unknown as CongCrm;
  const { e, chon } = engineGia();
  const d: LuuDeps = { store, crm, guiEmail: emailOk, nguonIp: "203.0.113.1", now: () => NOW, sinhToken: () => "TOKEN-A", sinhMa: () => "ABCDEFGHJK", khoaBam: () => KHOA, engine: () => e, ...them };
  return { d, crm, chon };
}
const phienGia = (): PhienLuu & { lienKet: ReturnType<typeof vi.fn> } => {
  const lienKet = vi.fn(async () => {});
  return { leadId: "lead-1", soDienThoai: "84905123456", lienKetLead: lienKet, lienKet };
};

const moi = (o: Record<string, unknown> = {}) => ({
  idempotencyKey: "khoa-gia-0123456789abcdef",  // gitleaks:allow
  vai: "ONG",
  bacHoc: "4",
  dongY: { xuLyHoSo: true, tiepThi: false },
  bai: { phuHuynh: { maBoDe: "PH", traLoi: { q1: 3, q2: 4 } }, hocSinh: { maBoDe: "TH", traLoi: { q1: 1, q2: 2, q3: 3 } } },
  ...o,
});

describe("[PP-LUU-01] hồ sơ rút gọn: không họ tên, không năm sinh, không điền giả", () => {
  it("lưu OK; store nhận hoTen=null và namSinh=null cho CẢ HAI người, bậc học đúng, vai KHÔNG vào consentSubjectRole", async () => {
    const { store, taoHoacLay } = taoStore();
    const { d } = deps(store, { phien: phienGia() });
    const r = await luuKetQuaDisc(moi(), d);
    expect(r.ok).toBe(true);
    const goi = taoHoacLay.mock.calls[0]![0];
    expect(goi.nguoi).toHaveLength(2);
    for (const n of goi.nguoi) {
      expect(n.hoTen).toBeNull();
      expect(n.namSinh).toBeNull();
    }
    expect(goi.nguoi[1]).toMatchObject({ role: "STUDENT", bacHoc: "4", nguoiLonQuanSat: false });
    expect(goi.consentSubjectRole).toBeNull(); // «ONG» là vai người làm khảo sát, KHÔNG phải bằng chứng ai đồng ý
    expect(JSON.stringify(goi)).not.toContain("ONG");
  });
  it("engine chọn bộ đề KHÔNG nhận năm sinh (không dựng giả); HS nhận bậc học", async () => {
    const { store } = taoStore();
    const { d, chon } = deps(store, { phien: phienGia() });
    await luuKetQuaDisc(moi({ bacHoc: "7" }), d);
    expect(chon).toHaveBeenCalledTimes(2);
    for (const [arg] of chon.mock.calls) expect("namSinh" in (arg as object)).toBe(false);
    expect(chon.mock.calls.find(([a]) => (a as { vai: string }).vai === "HS")![0]).toMatchObject({ bacHoc: "7" });
  });
  it.each([
    ["MN", true],
    ["1", true],
    ["2", true],
    ["3", false],
    ["12", false],
  ])("lớp %s ⇒ nguoiLonQuanSat=%s (theo LỚP, không theo tuổi)", async (bacHoc, quanSat) => {
    const { store, taoHoacLay } = taoStore();
    await luuKetQuaDisc(moi({ bacHoc }), deps(store, { phien: phienGia() }).d);
    expect(taoHoacLay.mock.calls[0]![0].nguoi[1]!.nguoiLonQuanSat).toBe(quanSat);
  });
  it("lưu thêm canhBao (chỉ MÃ) vào kết quả từng người để hồ sơ mở từ email vẫn hiện dải cảnh báo; không lưu xepHang/câu trả lời", async () => {
    const { store, taoHoacLay } = taoStore();
    await luuKetQuaDisc(moi(), deps(store, { phien: phienGia() }).d);
    for (const n of taoHoacLay.mock.calls[0]![0].nguoi) {
      expect(n.ketQua).toMatchObject({ canhBao: ["BAM_BUA", "MOT_COT"] });
      expect(JSON.stringify(n.ketQua)).not.toMatch(/xepHang|traLoi|q1/);
    }
  });
  it.each([
    ["thiếu vai", { vai: undefined }, "vai"],
    ["vai lạ", { vai: "NGUOI_GIAM_HO" }, "vai"],
    ["thiếu bậc học", { bacHoc: undefined }, "bacHoc"],
    ["bậc học là năm sinh", { bacHoc: "2016" }, "bacHoc"],
  ])("%s ⇒ DU_LIEU_KHONG_HOP_LE, không lưu", async (_t, o, truong) => {
    const { store, taoHoacLay } = taoStore();
    // Zod chặn trước (enum) hoặc `kiemTraHoSoRutGon` chặn: cả hai đều ra DU_LIEU_KHONG_HOP_LE / THIEU không lưu.
    const r = await luuKetQuaDisc(moi(o), deps(store, { phien: phienGia() }).d);
    expect(r.ok).toBe(false);
    expect(taoHoacLay).not.toHaveBeenCalled();
    if (!r.ok && r.chiTiet) expect(r.chiTiet.map((c) => c.truong).join()).toContain(truong);
  });
});

describe("[PP-LUU-02] PHIÊN: SĐT từ lead của cookie; lead đã có ⇒ KHÔNG gọi CRM, chỉ nối", () => {
  it("có phiên ⇒ KHÔNG gọi crm; gọi lienKetLead(submissionId, leadId của PHIÊN) đúng một lần", async () => {
    const { store } = taoStore();
    const phien = phienGia();
    const { d, crm } = deps(store, { phien });
    const r = await luuKetQuaDisc(moi(), d);
    expect(r.ok && r.submissionId).toBe("s1");
    expect(crm).not.toHaveBeenCalled(); // không tạo lead thứ hai, không ghi đè tên/địa chỉ/người phụ trách
    expect(phien.lienKet).toHaveBeenCalledTimes(1);
    expect(phien.lienKet).toHaveBeenCalledWith("s1", "lead-1");
  });
  it("SĐT trong body bị BỎ QUA khi có phiên: phoneKey tính từ SĐT của lead", async () => {
    const a = taoStore();
    const b = taoStore();
    await luuKetQuaDisc(moi(), deps(a.store, { phien: phienGia() }).d);
    await luuKetQuaDisc(moi({ soDienThoai: "0912 000 111" }), deps(b.store, { phien: phienGia() }).d);
    expect(b.taoHoacLay.mock.calls[0]![0].phoneKey).toBe(a.taoHoacLay.mock.calls[0]![0].phoneKey);
  });
  it("KHÔNG phiên và KHÔNG SĐT ⇒ PHIEN_KHONG_CO, không lưu (không lưu dữ liệu trẻ khi thiếu bản ghi đồng ý của chủ số)", async () => {
    const { store, taoHoacLay } = taoStore();
    const { d, crm } = deps(store);
    const r = await luuKetQuaDisc(moi(), d);
    expect(r).toEqual({ ok: false, loi: "PHIEN_KHONG_CO" });
    expect(taoHoacLay).not.toHaveBeenCalled();
    expect(crm).not.toHaveBeenCalled();
  });
  it("hồ sơ mới + SĐT trong body nhưng KHÔNG phiên (lai) ⇒ PHIEN_KHONG_CO; KHÔNG vào CRM cũ, KHÔNG lưu (CRM cũ từng tạo lead mang tên rỗng)", async () => {
    const { store, taoHoacLay } = taoStore();
    const { d, crm } = deps(store);
    const r = await luuKetQuaDisc(moi({ soDienThoai: "0905 123 456" }), d);
    expect(r).toEqual({ ok: false, loi: "PHIEN_KHONG_CO" });
    expect(crm).not.toHaveBeenCalled();
    expect(taoHoacLay).not.toHaveBeenCalled();
  });
  it("[U-01] V2 TẮT ⇒ consentVersion = phiên bản văn bản KHÔNG nhắc bộ quà (đúng điều người dùng thấy ở bước 1)", async () => {
    vi.stubEnv("GOC_GIA_DINH_V2_ENABLED", "");
    try {
      const { store, taoHoacLay } = taoStore();
      await luuKetQuaDisc(moi(), deps(store, { phien: phienGia() }).d);
      expect(taoHoacLay.mock.calls[0]![0].consentVersion).toBe("disc-bat-dau-2026-12-27-khong-qua");
    } finally {
      vi.unstubAllEnvs();
    }
  });
  it("thành công: consentVersion = văn bản bước 1 người dùng thật sự thấy; KHÔNG trả mã nhận; lời thông báo KHÔNG hướng dẫn kích hoạt bằng mã/năm sinh", async () => {
    vi.stubEnv("GOC_GIA_DINH_V2_ENABLED", "true"); // U-01: phiên bản có quà chỉ khi V2 bật (cùng điều kiện với /api/disc/bat-dau)
    const { store, taoHoacLay } = taoStore();
    const r = await luuKetQuaDisc(moi(), deps(store, { phien: phienGia() }).d);
    vi.unstubAllEnvs();
    expect(taoHoacLay.mock.calls[0]![0].consentVersion).toBe("disc-bat-dau-2026-12-27");
    expect(r.ok && r.maNhan).toBeNull();
    expect(r.ok && r.tokenTai).toBe(""); // W15: luồng mới KHÔNG BAO GIỜ nhận token tải (kể cả nội bộ)
    expect(r.ok && r.thongBao.chinh).toMatch(/đã được lưu/);
    expect(r.ok && JSON.stringify(r.thongBao)).not.toMatch(/kich-hoat|mã nhận|năm sinh/i);
    // đường cũ không đổi: vẫn có mã nhận + lời thông báo cũ
    const cu = await luuKetQuaDisc(
      { idempotencyKey: "khoa-gia-0123456789abcdef-xyz", soDienThoai: "0905 123 456", dongY: { xuLyHoSo: true, tiepThi: false }, phuHuynh: { hoTen: "Nguyễn Thị Mai", vaiTro: "ME", namSinh: 1988 }, hocSinh: { hoTen: "Trần Bảo Minh", namSinh: 2016, bacHoc: "4" }, bai: moi().bai },
      deps(taoStore().store).d,
    );
    expect(cu.ok && cu.maNhan).toBe("ABCDEFGHJK");
    expect(cu.ok && cu.thongBao.chinh).toMatch(/kich-hoat/);
  });
  it("lienKetLead ném ⇒ bài VẪN lưu và trả ok (dữ liệu đã an toàn)", async () => {
    const { store } = taoStore();
    const phien = phienGia();
    phien.lienKet.mockRejectedValue(new Error("db"));
    const r = await luuKetQuaDisc(moi(), deps(store, { phien }).d);
    expect(r.ok).toBe(true);
  });
  it("bấm lặp cùng khoá ⇒ cùng bản ghi, KHÔNG nối lead lần hai", async () => {
    const { store, taoHoacLay } = taoStore();
    const phien = phienGia();
    const { d } = deps(store, { phien });
    const r1 = await luuKetQuaDisc(moi(), d);
    const r2 = await luuKetQuaDisc(moi(), d);
    expect(r1.ok && r2.ok && r2.submissionId).toBe(r1.ok && r1.submissionId);
    expect(taoHoacLay.mock.calls[1]![0].idempotencyKey).toBe(taoHoacLay.mock.calls[0]![0].idempotencyKey);
    expect(phien.lienKet).toHaveBeenCalledTimes(1);
  });
});

describe("[PP-LUU-03] đường CŨ không đổi: SĐT trong body + CRM", () => {
  it("body cũ (họ tên + năm sinh) ⇒ lưu đủ tên/năm sinh, gọi crm một lần, consentSubjectRole = vai cũ", async () => {
    const { store, taoHoacLay } = taoStore();
    const { d, crm } = deps(store);
    const r = await luuKetQuaDisc(
      {
        idempotencyKey: "khoa-gia-0123456789abcdef",  // gitleaks:allow
        soDienThoai: "0905 123 456",
        dongY: { xuLyHoSo: true, tiepThi: false },
        phuHuynh: { hoTen: "Nguyễn Thị Mai", vaiTro: "ME", namSinh: 1988 },
        hocSinh: { hoTen: "Trần Bảo Minh", namSinh: 2016, bacHoc: "4" },
        bai: moi().bai,
      },
      d,
    );
    expect(r.ok).toBe(true);
    const goi = taoHoacLay.mock.calls[0]![0];
    expect(goi.consentSubjectRole).toBe("ME");
    expect(goi.nguoi[1]).toMatchObject({ hoTen: "Trần Bảo Minh", namSinh: 2016, bacHoc: "4" });
    expect(crm).toHaveBeenCalledTimes(1);
  });
});

describe("[PP-LUU-04] body đúng hợp đồng mới: dongY CHỈ có xuLyHoSo", () => {
  it("luuMoiSchema của hợp đồng ⇒ luuSchema của máy chủ chấp nhận y nguyên (tiepThi mặc định false)", async () => {
    const { luuMoiSchema } = await import("./tien-trinh/hop-dong");
    const { luuSchema } = await import("./luu");
    const body = luuMoiSchema.parse(moi());
    const p = luuSchema.safeParse(body);
    expect(p.success).toBe(true);
    expect(p.success && p.data.dongY).toEqual({ xuLyHoSo: true, tiepThi: false });
  });
});

describe("[PP-LUU-05] payloadHash của bài ĐƯỜNG CŨ không đổi sau khi thêm duDu8 (phát lại bài đã lưu trước deploy vẫn hợp lệ)", () => {
  it("hash của body cũ = hash của đúng tập trường GỐC (không có khoá duDu8)", async () => {
    const { store, taoHoacLay } = taoStore();
    const { d } = deps(store);
    const body = {
      idempotencyKey: "khoa-gia-0123456789abcdef",
      soDienThoai: "0905 123 456",
      dongY: { xuLyHoSo: true, tiepThi: false },
      phuHuynh: { hoTen: "Nguyễn Thị Mai", vaiTro: "ME", namSinh: 1988 },
      hocSinh: { hoTen: "Trần Bảo Minh", namSinh: 2016, bacHoc: "4" },
      bai: moi().bai,
    };
    await luuKetQuaDisc(body, d);
    const goi = taoHoacLay.mock.calls[0]![0];
    const { bamPayload } = await import("./luu");
    const { phoneKeyTuSdtChuan } = await import("./phone-key");
    const goc = bamPayload(
      {
        phoneKey: phoneKeyTuSdtChuan("84905123456", KHOA),
        email: null,
        tiepThi: false,
        vanBanHash: null,
        chienDich: goi.campaign,
        ph: { hoTen: "Nguyễn Thị Mai", vaiTro: "ME", namSinh: 1988 },
        hs: { hoTen: "Trần Bảo Minh", namSinh: 2016, bacHoc: "4" },
        nguonDiem: "SERVER",
        bai: body.bai,
        diem: null,
      },
      KHOA,
    );
    expect(goi.payloadHash).toBe(goc);
  });
});

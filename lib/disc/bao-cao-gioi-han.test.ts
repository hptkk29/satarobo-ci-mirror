/**
 * [PP-GH-*] Báo cáo GIỚI HẠN (trả lời phẳng) và lớp 3 «đã đủ 8 tuổi chưa?» — đi qua engine THẬT, từ hợp đồng tới đường lưu tới đường đọc.
 * Store là bộ nhớ. Dữ liệu GIẢ.
 */
import { describe, expect, it, vi } from "vitest";
import { engineThat } from "./engine-that";
import { luuKetQuaDisc, luuSchema, type BanGhi, type DiscStore, type LuuDeps, type PhienLuu } from "./luu";
import { docKetQuaDaLuu } from "./ket-qua-da-luu";
import { dungBaoCao, dungBaoCaoHtml, type BanTai } from "./tai-bao-cao";
import { dungKetQuaCongKhaiTuBai } from "./tai-bao-cao-ho-so";
import { dungLuot } from "./portal-doc";
import { chamCongKhai, yeuCauKetQuaSchema } from "./ket-qua-cong-khai/cham";
import { phanLoaiGioiHan } from "./phan-loai-bao-cao";
import { luuMoiSchema, ketQuaMoiSchema, bacHocBoDeSchema } from "./tien-trinh/hop-dong";
import { doCau, mucCua, traLoi, NAM_MAU } from "@/lib/goc-gia-dinh/qua/disc-ho-so.mau";

const NOW = new Date("2026-12-02T03:00:00Z");
const KHOA = "k".repeat(32);

/** Mọi câu ở MỨC GIỮA ⇒ hàng rào HL-1 chặn (TRA_LOI_PHANG). */
function baiPhang(ma: string): Record<string, number> {
  const { cau, max } = doCau(ma);
  return Object.fromEntries(cau.map((c) => [c.id, (max + 1) / 2]));
}
const baiTot = (ma: string, dang = "don-D") => traLoi(ma, mucCua(dang));
const boCua = (bacHoc: string, o: { duDu8?: boolean; namSinh?: number } = {}) => engineThat.chonBoDe({ vai: "HS", bacHoc, ...o, namNay: NAM_MAU })!;
const boPH = engineThat.chonBoDe({ vai: "PH", namNay: NAM_MAU })!;

function taoStore() {
  const goi: Array<Parameters<DiscStore["taoHoacLayTheoKhoa"]>[0]> = [];
  const dong = new Map<string, BanGhi>();
  const store: DiscStore = {
    taoHoacLayTheoKhoa: vi.fn(async (d) => {
      goi.push(d);
      const co = dong.get(d.idempotencyKey);
      if (co) return { ban: co, taoMoi: false };
      const ban: BanGhi = {
        id: `s${dong.size + 1}`,
        phoneKey: d.phoneKey,
        emailStatus: d.emailStatus,
        emailTo: d.emailTo,
        claimStatus: "PENDING_CLAIM",
        payloadHash: d.payloadHash,
        deletedAt: null,
        retainUntil: d.retainUntil,
      };
      dong.set(d.idempotencyKey, ban);
      return { ban, taoMoi: true };
    }),
    xoayTokenTai: vi.fn(async () => true),
    demTheoPhone: vi.fn(async () => ({ theoCap: 0, theoPhone: 0 })),
  };
  return { store, goi };
}
const phien = (): PhienLuu => ({ leadId: "lead-1", soDienThoai: "84905123456", lienKetLead: vi.fn(async () => {}) });
const deps = (store: DiscStore, them: Partial<LuuDeps> = {}): LuuDeps => ({
  store,
  crm: vi.fn(async () => ({ leadId: null })),
  guiEmail: async () => ({ ok: false, loi: "KHONG_CAN" }),
  nguonIp: "203.0.113.1",
  now: () => NOW,
  sinhToken: () => "TOKEN-A",
  sinhMa: () => "ABCDEFGHJK",
  khoaBam: () => KHOA,
  engine: () => engineThat,
  phien: phien(),
  ...them,
});
let dem = 0;
const luuMoi = (bacHoc: string, ph: Record<string, number>, hs: Record<string, number>, o: { duDu8?: boolean } = {}) => {
  const bo = boCua(bacHoc, o);
  dem += 1;
  return {
    idempotencyKey: `pp-gh-${dem}-padpadpadpadpadpad`,
    vai: "ME",
    bacHoc,
    dongY: { xuLyHoSo: true },
    bai: { phuHuynh: { maBoDe: boPH.ma, traLoi: ph }, hocSinh: { maBoDe: bo.ma, traLoi: hs } },
    ...o,
  };
};

describe("[PP-GH-01] /luu luồng MỚI: trả lời phẳng ⇒ LƯU báo cáo GIỚI HẠN, không điểm giả", () => {
  it.each([
    ["con phẳng", "8", false, true],
    ["ba/mẹ phẳng", "8", true, false],
    ["cả hai phẳng", "8", true, true],
  ])("%s ⇒ ok:true, baoCao đúng loại, `result` không có điểm", async (_t, bac, phPhang, hsPhang) => {
    const { store, goi } = taoStore();
    const bo = boCua(bac);
    const r = await luuKetQuaDisc(luuMoi(bac, phPhang ? baiPhang(boPH.ma) : baiTot(boPH.ma), hsPhang ? baiPhang(bo.ma) : baiTot(bo.ma, "pha-DI")), deps(store));
    expect(r.ok, JSON.stringify(r)).toBe(true);
    if (!r.ok) return;
    expect(r.baoCao.phuHuynh.loai).toBe(phPhang ? "GIOI_HAN" : "DAY_DU");
    expect(r.baoCao.hocSinh.loai).toBe(hsPhang ? "GIOI_HAN" : "DAY_DU");
    const [ph, hs] = goi[0]!.nguoi;
    for (const [n, phang] of [
      [ph!, phPhang],
      [hs!, hsPhang],
    ] as const) {
      const kq = docKetQuaDaLuu(n.ketQua);
      expect(kq?.loai).toBe(phang ? "GIOI_HAN" : "DAY_DU");
      if (phang) {
        expect(n.ketQua).toEqual({ loai: "GIOI_HAN", tang: "PHAN_HOA_THAP", lyDo: "TRA_LOI_PHANG", maBoDe: expect.any(String), phienBanBoDe: expect.any(String) });
        expect(JSON.stringify(n.ketQua)).not.toMatch(/diem|"D"|traLoi/); // KHÔNG điểm giả, KHÔNG câu trả lời
      } else {
        expect(n.ketQua).toMatchObject({ loai: "DAY_DU", tang: expect.stringMatching(/NOI_BAT|KET_HOP|CAN_BANG|DIEM_THAP/) });
      }
    }
  });
  it("luồng CŨ (họ tên + năm sinh) vẫn TỪ CHỐI trả lời phẳng — không đổi hành vi bài cũ", async () => {
    const { store, goi } = taoStore();
    const namSinh = NAM_MAU - 13;
    const bo = boCua("8", { namSinh });
    const r = await luuKetQuaDisc(
      {
        idempotencyKey: "khoa-gia-0123456789abcdef",
        soDienThoai: "0905123456",
        dongY: { xuLyHoSo: true, tiepThi: false },
        phuHuynh: { hoTen: "Nguyễn Thị Mai", vaiTro: "ME", namSinh: 1988 },
        hocSinh: { hoTen: "Trần Bảo Minh", namSinh, bacHoc: "8" },
        bai: { phuHuynh: { maBoDe: boPH.ma, traLoi: baiTot(boPH.ma) }, hocSinh: { maBoDe: bo.ma, traLoi: baiPhang(bo.ma) } },
      },
      deps(store, { phien: undefined, now: () => new Date("2026-11-01T03:00:00Z") }),
    );
    expect(r.ok).toBe(false);
    expect(goi).toHaveLength(0);
  });
  it("câu thiếu / giá trị lạ VẪN là từ chối (không thành báo cáo giới hạn)", async () => {
    const { store, goi } = taoStore();
    const bo = boCua("8");
    const thieu = baiTot(bo.ma);
    delete thieu[Object.keys(thieu)[0]!];
    expect((await luuKetQuaDisc(luuMoi("8", baiTot(boPH.ma), thieu), deps(store))).ok).toBe(false);
    const la = { ...baiTot(bo.ma), [Object.keys(baiTot(bo.ma))[0]!]: 99 };
    expect((await luuKetQuaDisc(luuMoi("8", baiTot(boPH.ma), la), deps(store))).ok).toBe(false);
    expect(goi).toHaveLength(0);
  });
  it("bấm lặp bài giới hạn ⇒ cùng bản ghi, cùng loại báo cáo", async () => {
    const { store } = taoStore();
    const bo = boCua("8");
    const body = luuMoi("8", baiTot(boPH.ma), baiPhang(bo.ma));
    const a = await luuKetQuaDisc(body, deps(store));
    const b = await luuKetQuaDisc(body, deps(store));
    expect(a.ok && b.ok && b.submissionId).toBe(a.ok && a.submissionId);
    expect(b.ok && b.baoCao.hocSinh).toEqual(phanLoaiGioiHan());
  });
});

describe("[PP-GH-02] đường ĐỌC dòng GIỚI HẠN không vỡ và nói thật", () => {
  const hang = (phPhang: boolean, hsPhang: boolean): BanTai => {
    const ghi = (phang: boolean, ma: string) =>
      phang ? { loai: "GIOI_HAN", tang: "PHAN_HOA_THAP", lyDo: "TRA_LOI_PHANG", maBoDe: ma, phienBanBoDe: "v1" } : { diem: { D: 80, I: 20, S: 30, C: 10 }, maBoDe: ma, phienBanBoDe: "v1" };
    return {
      id: "b1",
      createdAt: NOW,
      engineVersion: "e",
      downloadTokenHash: "h",
      downloadTokenExpires: new Date(NOW.getTime() + 60_000),
      claimStatus: "PENDING_CLAIM",
      deletedAt: null,
      subjects: [
        { role: "PARENT", fullName: null, birthYear: null, grade: null, observedByAdult: false, result: ghi(phPhang, "PH") },
        { role: "STUDENT", fullName: null, birthYear: null, grade: "8", observedByAdult: false, result: ghi(hsPhang, "THCS") },
      ],
    } as unknown as BanTai;
  };
  it("docKetQuaDaLuu: dòng cũ (chỉ điểm) ⇒ DAY_DU; dòng giới hạn ⇒ GIOI_HAN; rác ⇒ null", () => {
    expect(docKetQuaDaLuu({ diem: { D: 1, I: 2, S: 3, C: 4 }, maBoDe: "TH", phienBanBoDe: "v" })?.loai).toBe("DAY_DU");
    expect(docKetQuaDaLuu({ loai: "GIOI_HAN", tang: "PHAN_HOA_THAP", lyDo: "TRA_LOI_PHANG", maBoDe: "TH", phienBanBoDe: "v" })?.loai).toBe("GIOI_HAN");
    expect(docKetQuaDaLuu({ loai: "GIOI_HAN", tang: "NOI_BAT", lyDo: "TRA_LOI_PHANG", maBoDe: "TH", phienBanBoDe: "v" })).toBeNull();
    expect(docKetQuaDaLuu(null)).toBeNull();
    expect(docKetQuaDaLuu({})).toBeNull();
  });
  it("/disc/xem (dungKetQuaCongKhaiTuBai): một phía giới hạn ⇒ vẫn dựng được; phía đó ok:false + GIOI_HAN, không ghép đôi", () => {
    const r = dungKetQuaCongKhaiTuBai(hang(false, true));
    expect(r).not.toBeNull();
    expect(r!.phuHuynh.ok).toBe(true);
    expect(r!.hocSinh).toMatchObject({ ok: false, phanLoai: { loai: "GIOI_HAN" } });
    expect(r!.ghepDoi).toBeNull();
    const hai = dungKetQuaCongKhaiTuBai(hang(true, true));
    expect(hai!.phuHuynh.ok === false && hai!.hocSinh.ok === false).toBe(true);
    expect(hai!.nhom).toEqual([]); // không gán Robot, kể cả ở dữ liệu (Codex W7)
    expect(JSON.stringify(hai)).not.toMatch(/nhanVat|"diem"/);
    expect(dungKetQuaCongKhaiTuBai(hang(false, true))!.nhom).toHaveLength(4);
  });
  it("PDF/HTML (dungBaoCao): một phía giới hạn ⇒ có báo cáo, KHÔNG bảng điểm cho phía đó, có lời trung thực, không «null»/«undefined»", () => {
    const b = dungBaoCao(hang(true, false));
    expect(b).not.toBeNull();
    const html = dungBaoCaoHtml(b!);
    expect(html).toContain("chưa đủ rõ để chọn ra nhóm nổi bật");
    expect(html).toContain("chưa nghiêng rõ về nhóm nào");
    expect(html).not.toMatch(/null|undefined|NaN|Làm lại/);
    expect((html.match(/<table>/g) ?? []).length).toBe(1); // chỉ người có điểm
  });
  it("cổng phụ huynh (dungLuot): dòng giới hạn ⇒ loai=GIOI_HAN, diem=null (KHÁC «không đọc được» loai=null)", () => {
    const l = dungLuot({ id: "x", createdAt: NOW, engineVersion: "e", subjects: hang(true, false).subjects as never });
    expect(l.nguoi.map((n) => [n.loai, n.tang, n.diem === null])).toEqual([
      ["GIOI_HAN", "PHAN_HOA_THAP", true],
      ["DAY_DU", "NOI_BAT", false],
    ]);
    const hong = dungLuot({ id: "y", createdAt: NOW, engineVersion: "e", subjects: [{ role: "PARENT", fullName: null, birthYear: null, grade: null, observedByAdult: false, result: { rac: 1 } }] });
    expect(hong.nguoi[0]).toMatchObject({ loai: null, diem: null });
  });
});

describe("[PP-GH-03] lớp 3 «đã đủ 8 tuổi chưa?» (duDu8)", () => {
  it("chọn bộ đề: false ⇒ MN trùng khít namSinh = NAM−7; true / vắng ⇒ TH trùng khít NAM−8; năm sinh thật thắng; lớp khác BỎ QUA", () => {
    expect(boCua("3", { duDu8: false }).ma).toBe(boCua("3", { namSinh: NAM_MAU - 7 }).ma);
    expect(boCua("3", { duDu8: false }).ma).toBe("MN");
    expect(boCua("3", { duDu8: true }).ma).toBe(boCua("3", { namSinh: NAM_MAU - 8 }).ma);
    expect(boCua("3", { duDu8: true }).ma).toBe("TH");
    expect(boCua("3").ma).toBe("TH");
    expect(boCua("3", { duDu8: false, namSinh: NAM_MAU - 9 }).ma).toBe("TH"); // năm sinh thật thắng
    expect(boCua("3", { duDu8: true, namSinh: NAM_MAU - 7 }).ma).toBe("MN");
    for (const bac of ["MN", "1", "2", "4", "5", "6", "9", "10", "12"]) expect(boCua(bac, { duDu8: false }).ma, bac).toBe(boCua(bac).ma);
  });
  it("kết quả công khai lớp 3: duDu8=false TRÙNG KHÍT từng byte đường cũ namSinh=NAM−7; duDu8=true/vắng trùng NAM−8", () => {
    const chamVoi = (con: { bacHoc: string; namSinh?: number; duDu8?: boolean }) => {
      const bo = engineThat.chonBoDe({ vai: "HS", bacHoc: "3", ...(con.namSinh ? { namSinh: con.namSinh } : {}), ...(con.duDu8 === undefined ? {} : { duDu8: con.duDu8 }), namNay: NAM_MAU })!;
      return chamCongKhai({ con, bai: { phuHuynh: { maBoDe: boPH.ma, traLoi: baiTot(boPH.ma) }, hocSinh: { maBoDe: bo.ma, traLoi: baiTot(bo.ma, "pha-DI") } } }, engineThat, NAM_MAU);
    };
    const so = (a: { bacHoc: string; namSinh?: number; duDu8?: boolean }, b: { bacHoc: string; namSinh?: number; duDu8?: boolean }) =>
      expect(JSON.stringify(chamVoi(a))).toBe(JSON.stringify(chamVoi(b)));
    so({ bacHoc: "3", duDu8: false }, { bacHoc: "3", namSinh: NAM_MAU - 7 });
    so({ bacHoc: "3", duDu8: true }, { bacHoc: "3", namSinh: NAM_MAU - 8 });
    so({ bacHoc: "3" }, { bacHoc: "3", namSinh: NAM_MAU - 8 });
  });
  it("đọc lại dòng ĐÃ LƯU (lớp 3, bộ MN do duDu8=false): chữ báo cáo của /disc/xem trùng khít đường chấm ngay — không rơi về lứa TH theo lớp", async () => {
    const boMN = boCua("3", { duDu8: false });
    const traLoiHs = baiTot(boMN.ma, "pha-DI");
    const ngay = chamCongKhai({ con: { bacHoc: "3", duDu8: false }, bai: { phuHuynh: { maBoDe: boPH.ma, traLoi: baiTot(boPH.ma) }, hocSinh: { maBoDe: boMN.ma, traLoi: traLoiHs } } }, engineThat, NAM_MAU);
    if (!ngay.ok || !ngay.ketQua.hocSinh.ok) throw new Error("phải chấm được");
    const kqHs = engineThat.cham(boMN.ma, traLoiHs);
    const kqPh = engineThat.cham(boPH.ma, baiTot(boPH.ma));
    if (!kqHs.ok || !kqPh.ok) throw new Error("phải chấm được");
    const luuLai = (k: typeof kqHs.ketQua) => ({ diem: k.diem, maBoDe: k.maBoDe, phienBanBoDe: k.phienBanBoDe, ...(k.canhBao?.length ? { canhBao: k.canhBao } : {}) });
    const ban = { createdAt: NOW, subjects: [{ role: "PARENT", fullName: null, birthYear: null, grade: null, observedByAdult: false, result: luuLai(kqPh.ketQua) }, { role: "STUDENT", fullName: null, birthYear: null, grade: "3", observedByAdult: true, result: luuLai(kqHs.ketQua) }] } as unknown as BanTai;
    const doc = dungKetQuaCongKhaiTuBai(ban);
    expect(doc).not.toBeNull();
    const a = doc!.hocSinh;
    const b = ngay.ketQua.hocSinh;
    if (!a.ok) throw new Error("phải có kết quả");
    // `bonNhom[].bieuHien` là chỗ chữ ĐỔI THEO LỨA — so cả khối để lứa sai (TH thay vì MN) không lọt.
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });
  it("hợp đồng → máy chủ, từng đầu vào KHÔNG làm rơi duDu8 (lược đồ cắt khoá lạ): bo-de, ket-qua, luu", () => {
    expect(bacHocBoDeSchema.parse({ vai: "HS", bacHoc: "3", duDu8: false }).duDu8).toBe(false);
    const bai = { phuHuynh: { maBoDe: "PH", traLoi: { a: 1 } }, hocSinh: { maBoDe: "MN", traLoi: { a: 1 } } };
    const kq = ketQuaMoiSchema.parse({ con: { bacHoc: "3", duDu8: false }, bai });
    expect(yeuCauKetQuaSchema.parse(kq).con.duDu8).toBe(false);
    const luu = luuMoiSchema.parse({ idempotencyKey: "khoa-gia-0123456789abcdef", vai: "BO", bacHoc: "3", duDu8: false, bai, dongY: { xuLyHoSo: true } });
    expect(luuSchema.parse(luu).duDu8).toBe(false);
  });
  it("/luu lớp 3: duDu8=false ⇒ bộ MN, observedByAdult=true; vắng/true ⇒ TH, false; bộ lệch (client gửi bộ TH khi false) ⇒ từ chối", async () => {
    for (const [duDu8, boMong, quanSat] of [
      [false, "MN", true],
      [true, "TH", false],
      [undefined, "TH", false],
    ] as const) {
      const { store, goi } = taoStore();
      const o = duDu8 === undefined ? {} : { duDu8 };
      const bo = boCua("3", o);
      const r = await luuKetQuaDisc(luuMoi("3", baiTot(boPH.ma), baiTot(bo.ma, "pha-DI"), o), deps(store));
      expect(r.ok, String(duDu8)).toBe(true);
      const hs = goi[0]!.nguoi[1]!;
      expect((hs.ketQua as { maBoDe: string }).maBoDe).toBe(boMong);
      expect(hs.nguoiLonQuanSat).toBe(quanSat);
      expect(hs.bacHoc).toBe("3");
      expect(hs.namSinh).toBeNull(); // KHÔNG dựng năm sinh giả
    }
    const { store, goi } = taoStore();
    const boTH = boCua("3");
    // server chọn MN (duDu8=false) nhưng client gửi bài của bộ TH ⇒ bộ đề lệch ⇒ từ chối
    const body = { ...luuMoi("3", baiTot(boPH.ma), baiTot(boTH.ma)), duDu8: false };
    expect((await luuKetQuaDisc(body, deps(store))).ok).toBe(false);
    expect(goi).toHaveLength(0);
  });
});

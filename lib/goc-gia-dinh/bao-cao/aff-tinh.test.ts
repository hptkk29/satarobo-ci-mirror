// [GGD-AFF-T] Phép tính báo cáo link aff theo trang Góc gia đình — THUẦN.
import { describe, expect, it } from "vitest";
import { nguonCuaDuong, tinhBaoCaoAff, trangCuaLead, type DongLeadAff } from "./aff-tinh";

const lead = (p: Partial<DongLeadAff>): DongLeadAff => ({
  landingPage: "/disc",
  familyGifts: ["disc"],
  familyConsentStage: "TAI_LIEU",
  convertedAt: null,
  hocThu: false,
  partyId: null,
  ...p,
});
const trang = (kq: ReturnType<typeof tinhBaoCaoAff>, n: string) => kq.find((t) => t.nguon === n)!;

describe("[GGD-AFF-T-01] nguonCuaDuong", () => {
  it("đọc đúng ba trang quà, bỏ dấu / cuối, query, chữ hoa; trang khác ⇒ null", () => {
    expect(nguonCuaDuong("/disc")).toBe("disc");
    expect(nguonCuaDuong("/suc-khoe/")).toBe("suc-khoe");
    expect(nguonCuaDuong("/Tu-Sach?x=1")).toBe("tu-sach");
    expect(nguonCuaDuong("/")).toBeNull();
    expect(nguonCuaDuong("/disc/xem")).toBeNull();
    expect(nguonCuaDuong(null)).toBeNull();
  });
});

describe("[GGD-AFF-T-02] lượt bấm theo TRANG CỦA LINK", () => {
  it("chỉ `OK` vào cột lượt bấm (gom theo đối tác); link hỏng đếm riêng; link trang chủ / tài sản lạ bị bỏ", () => {
    const kq = tinhBaoCaoAff({
      taiSan: [
        { id: "a1", landingPath: "/disc", partyId: "p1" },
        { id: "a2", landingPath: "/disc", partyId: "p2" },
        { id: "a3", landingPath: "/", partyId: "p1" },
      ],
      luotBam: [
        { assetId: "a1", outcome: "OK", n: 5 },
        { assetId: "a1", outcome: "REVOKED", n: 2 },
        { assetId: "a2", outcome: "OK", n: 3 },
        { assetId: "a3", outcome: "OK", n: 99 },
        { assetId: "khong-co", outcome: "OK", n: 7 },
      ],
      lead: [],
    });
    const d = trang(kq, "disc");
    expect(d).toMatchObject({ bam: 8, bamLinkHong: 2 });
    expect(d.doiTac.map((x) => [x.partyId, x.bam])).toEqual([
      ["p1", 5],
      ["p2", 3],
    ]);
    expect(trang(kq, "tu-sach").bam + trang(kq, "suc-khoe").bam).toBe(0);
  });
});

describe("[GGD-AFF-T-03] lead điền SĐT theo TRANG (trang tạo lead ∪ bộ quà đã nhận)", () => {
  it("trangCuaLead: trang tạo lead + bộ quà; trang ngoài Góc gia đình và mã quà rác bị bỏ", () => {
    expect(trangCuaLead({ landingPage: "/disc", familyGifts: [] })).toEqual(["disc"]);
    expect(trangCuaLead({ landingPage: "/lien-he", familyGifts: ["tu-sach", "rac"] })).toEqual(["tu-sach"]);
    expect(trangCuaLead({ landingPage: "/tu-sach", familyGifts: ["disc"] })).toEqual(["disc", "tu-sach"]);
    expect(trangCuaLead({ landingPage: null, familyGifts: null })).toEqual([]);
  });

  it("tách qua aff theo đối tác / không qua aff; nhận quà, tư vấn, học thử, ghi danh đếm đúng; hai trang ⇒ cả hai hàng", () => {
    const kq = tinhBaoCaoAff({
      taiSan: [],
      luotBam: [],
      lead: [
        lead({ partyId: "p1", familyConsentStage: "TU_VAN", hocThu: true }),
        lead({ partyId: "p1", convertedAt: new Date("2026-12-20T03:00:00Z"), familyGifts: ["disc", "tu-sach"] }),
        lead({ partyId: null }),
        lead({ partyId: "p2", landingPage: "/suc-khoe", familyGifts: ["suc-khoe"], familyConsentStage: "NHAN_TIN" }),
        lead({ landingPage: "/", familyGifts: ["rac"] }),
      ],
    });
    const d = trang(kq, "disc");
    expect(d.tong).toEqual({ lead: 3, nhanQua: 3, tuVan: 1, hocThu: 1, ghiDanh: 1 });
    expect(d.khongAff).toEqual({ lead: 1, nhanQua: 1, tuVan: 0, hocThu: 0, ghiDanh: 0 });
    expect(d.doiTac).toEqual([{ partyId: "p1", bam: 0, lead: 2, nhanQua: 2, tuVan: 1, hocThu: 1, ghiDanh: 1 }]);
    expect(trang(kq, "tu-sach").tong).toMatchObject({ lead: 1, nhanQua: 1 });
    expect(trang(kq, "suc-khoe").doiTac).toEqual([{ partyId: "p2", bam: 0, lead: 1, nhanQua: 1, tuVan: 0, hocThu: 0, ghiDanh: 0 }]);
  });

  it("lưu bài DISC / tải ebook = ĐIỀN SĐT nhưng KHÔNG nhận quà (familyGifts rỗng) — vẫn được đếm", () => {
    const kq = tinhBaoCaoAff({
      taiSan: [],
      luotBam: [],
      lead: [lead({ partyId: "p1", familyGifts: [] }), lead({ landingPage: "/tu-sach", familyGifts: [] })],
    });
    expect(trang(kq, "disc").tong).toMatchObject({ lead: 1, nhanQua: 0 });
    expect(trang(kq, "disc").doiTac[0]).toMatchObject({ partyId: "p1", lead: 1, nhanQua: 0 });
    expect(trang(kq, "tu-sach").khongAff).toMatchObject({ lead: 1, nhanQua: 0 });
  });

  it("đối tác có lượt bấm và lead ở cùng trang nằm CHUNG một dòng; sắp theo lead rồi lượt bấm", () => {
    const kq = tinhBaoCaoAff({
      taiSan: [
        { id: "a1", landingPath: "/disc", partyId: "p1" },
        { id: "a2", landingPath: "/disc", partyId: "p2" },
      ],
      luotBam: [
        { assetId: "a1", outcome: "OK", n: 10 },
        { assetId: "a2", outcome: "OK", n: 1 },
      ],
      lead: [lead({ partyId: "p2" })],
    });
    expect(trang(kq, "disc").doiTac.map((x) => [x.partyId, x.bam, x.lead])).toEqual([
      ["p2", 1, 1],
      ["p1", 10, 0],
    ]);
  });
});

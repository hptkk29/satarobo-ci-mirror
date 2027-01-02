import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { cauRutGon } from "@/lib/disc/engine-that";
import { rutChungCu } from "@/lib/disc/hieu-nhau/khia-canh";

import { dungTheThanhVien } from "./man-hinh";
import { dungManNha } from "./man-hinh-nha";
import { baiTuHang, chuaRoTuHang } from "./doc";
import { dauVaoNha } from "./fixture";
import { DAU_CHUA_RO, type BaiChuaRo } from "./kieu";

/** [DISC-04] Sổ có bài làm TRƯỚC khi V3 giữ câu trả lời: kết quả phải hiện, không ai bị gọi là «chưa làm». */
describe("[MHN] bản đồ nhà với dữ liệu cũ", () => {
  const dv = dauVaoNha("du-ca-nha");
  const trong = { canCu: new Map<string, unknown>(), dauVet: [] };

  it("cả nhà đã làm bài cũ: ai cũng có kết quả, đủ mọi thẻ cặp, chỉ MỜI cập nhật một người", () => {
    const vm = dungManNha(dv, trong, 2026);
    expect(vm.nguoi.map((n) => n.trangThai)).toEqual(dv.thanhVien.map(() => "cu"));
    for (const n of vm.nguoi) {
      expect(n.ketQuaCu!.nhan).toBeTruthy();
      expect(n.ketQuaCu!.diem).toHaveLength(4);
    }
    const so = dv.thanhVien.length;
    expect(vm.cap).toEqual([]);
    expect(vm.capCu).toHaveLength((so * (so - 1)) / 2);
    expect(vm.goiY).toHaveLength(1);
    expect(vm.goiY[0]).toMatchObject({ loai: "lam-bai", daCo: true, tieuDe: "Cập nhật DISC để khám phá thêm" });
    expect(JSON.stringify(vm.goiY)).not.toMatch(/chưa có hồ sơ|Bắt đầu phần/);
    // Không bịa phân tích sâu.
    expect(vm.chanDung).toEqual({});
  });

  it("trạng thái khớp màn «Thành viên»: bản đồ nói chưa làm khi và chỉ khi thẻ thành viên chưa có kết quả", () => {
    for (const kb of ["mot-tu-lam", "hai-tu-lam", "ba-ho-so-mot-uoc", "du-ca-nha"] as const) {
      const d = dauVaoNha(kb);
      const the = new Map(dungTheThanhVien(d).the.map((t) => [t.id, t.trangThai]));
      for (const n of dungManNha(d, trong, 2026).nguoi) expect(n.trangThai === "chua", `${kb} ${n.ten}`).toBe(!["xong", "uoc"].includes(the.get(n.id)!));
    }
  });

  it("một người đã cập nhật, ba người còn bài cũ: kết quả cũ vẫn còn, cặp cũ chỉ rõ ai cần cập nhật", () => {
    const b = dv.bai.find((x) => x.boDe === "PH")!;
    const cau = rutChungCu("PH", Object.fromEntries([...cauRutGon("PH")].map((m, i) => [m, [5, 1, 4, 2][i % 4]!])));
    const vm = dungManNha(dv, { ...trong, canCu: new Map([[b.id, cau]]) }, 2026);
    const moi = vm.nguoi.find((n) => n.id === b.thanhVienId)!;
    expect(moi).toMatchObject({ trangThai: "du", ketQuaCu: null });
    expect(vm.nguoi.filter((n) => n.trangThai === "cu")).toHaveLength(dv.thanhVien.length - 1);
    for (const c of vm.capCu) expect(c.canCapNhat.map((n) => n.id)).not.toContain(moi.id);
  });
});

describe("[MHN-CR] lần làm chưa xác định được xu hướng nổi trội", () => {
  const hang = { id: "r1", thanhVienId: "x", tenLuc: "Bé", boDe: "TH", phienBanBoDe: "1.1-r16", cachLam: "TU_LAM", diem: DAU_CHUA_RO, kieu: DAU_CHUA_RO, canhBao: [], createdAt: new Date("2026-12-31T03:00:00Z") };
  const dv = dauVaoNha("du-ca-nha");
  const [a, b, ...conLai] = dv.thanhVien;
  const ro = (tv: { id: string }, boDe: BaiChuaRo["boDe"], id = `ro-${tv.id}`): BaiChuaRo => ({ id, thanhVienId: tv.id, tenLuc: "x", boDe, phienBanBoDe: "1.1-r16", cachLam: "TU_LAM", createdAt: new Date("2026-12-31T03:00:00Z") });
  const mucGiua = (boDe: "PH" | "TH", v: number, le: Record<number, number> = {}) => rutChungCu(boDe, Object.fromEntries([...cauRutGon(boDe)].map((m, i) => [m, le[i] ?? v])));

  it("dòng mang dấu không bao giờ lọt vào đường đọc điểm: mã cũ (và khi lùi cờ) bỏ qua nó", () => {
    expect(baiTuHang(hang)).toBeNull();
    expect(chuaRoTuHang(hang)).toMatchObject({ id: "r1", boDe: "TH", cachLam: "TU_LAM" });
    expect(chuaRoTuHang({ ...hang, kieu: { loai: "deu" } })).toBeNull();
    expect(chuaRoTuHang({ ...hang, kieu: null })).toBeNull();
  });

  it("mọi câu ở mức giữa: có mặt trên bản đồ, không điểm, không nét, cặp nói là chưa đủ dữ liệu, không ai bị gọi là chưa làm", () => {
    const bai = dv.bai.filter((x) => x.thanhVienId !== a!.id);
    const d = { canCu: new Map<string, unknown>([[`ro-${a!.id}`, mucGiua("PH", 3)]]), dauVet: [] };
    const vm = dungManNha({ thanhVien: dv.thanhVien, bai, chuaRo: [ro(a!, "PH")] }, d, 2026);
    const n = vm.nguoi.find((x) => x.id === a!.id)!;
    expect(n).toMatchObject({ trangThai: "chua-ro", ketQuaCu: null });
    expect(n.chuaRo).toHaveLength(1);
    expect(vm.chanDung[a!.id]!.net).toEqual([]);
    expect(vm.chanDung[a!.id]!.manh).toEqual([]);
    // Thẻ cặp bốn nhóm cần điểm của cả hai.
    expect(vm.capCu.some((c) => [c.a.id, c.b.id].includes(a!.id))).toBe(false);
    expect(JSON.stringify(vm.goiY)).not.toMatch(new RegExp(`${a!.ten} chưa có hồ sơ`));
    expect(dungTheThanhVien({ ...dv, bai, chup: null, chuaRo: [ro(a!, "PH")] }).the[0]).toMatchObject({ trangThai: "chua-ro", nhanTrangThai: "Chưa rõ xu hướng", chinh: null });
  });

  it("hai người đều chưa rõ: không cặp nào có nhận xét", () => {
    const d = { canCu: new Map<string, unknown>([[`ro-${a!.id}`, mucGiua("PH", 3)], [`ro-${b!.id}`, mucGiua("PH", 3)]]), dauVet: [] };
    const vm = dungManNha({ thanhVien: [a!, b!], bai: [], chuaRo: [ro(a!, "PH"), ro(b!, "PH")] }, d, 2026);
    expect(vm.cap).toHaveLength(1);
    expect(vm.cap[0]).toMatchObject({ chinh: null, tieuDe: null, thuTu: [], soGiong: 0, soKhac: 0 });
    expect(vm.goiY.every((g) => g.loai === "lam-bai")).toBe(true);
  });

  it("chỉ có câu trả lời nghiêng rõ mới thành nhận xét; không giữ câu trả lời thì không có nhận xét nào", () => {
    const cc = mucGiua("PH", 3);
    const [o] = Object.keys(cc);
    const mot = { ...cc, [o!]: { ...cc[o!]!, v: 5 } };
    const nha = { thanhVien: [a!], bai: [], chuaRo: [ro(a!, "PH")] };
    const net = dungManNha(nha, { canCu: new Map<string, unknown>([[`ro-${a!.id}`, mot]]), dauVet: [] }, 2026).chanDung[a!.id]!.net;
    expect(net).toHaveLength(1);
    expect(net[0]!.canCu.map((c) => c.cau)).toHaveLength(1);
    expect(net[0]!.mong).toBe(true);
    expect(dungManNha(nha, { canCu: new Map(), dauVet: [] }, 2026).chanDung[a!.id]!.net).toEqual([]);
  });

  it("lần chưa rõ mới hơn không đẩy lùi kết quả đã có của cùng người", () => {
    const vm = dungManNha({ thanhVien: dv.thanhVien, bai: dv.bai, chuaRo: [ro(a!, "PH")] }, { canCu: new Map(), dauVet: [] }, 2026);
    expect(vm.nguoi.map((n) => n.trangThai)).toEqual(dv.thanhVien.map(() => "cu"));
    expect(vm.nguoi[0]!.chuaRo).toHaveLength(1);
    expect(conLai.length).toBeGreaterThan(0);
  });

  it("bốn nhóm gần bằng nhau: thẻ thành viên không gọi tên nhóm nào", () => {
    const deu = dv.bai.map((x) => ({ ...x, diem: { D: 51, I: 50, S: 50, C: 49 }, kieu: { loai: "deu" as const } }));
    for (const t of dungTheThanhVien({ ...dv, bai: deu, chup: null }).the) {
      expect(t.hoSo).toContain("chưa có xu hướng nổi trội");
      expect(t.chinh).toBeNull();
    }
  });
});

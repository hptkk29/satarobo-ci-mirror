// @vitest-environment node
/**
 * [DISC-HSB-*] Dựng lại hồ sơ hiển thị từ điểm ĐÃ LƯU + bản in/báo cáo chịu được bài không có tên/năm sinh (luồng Progressive Profiling).
 * Dùng cấu hình diễn giải THẬT của engine (không giả chữ). Dữ liệu GIẢ.
 */
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { canhBaoDaLuu, dungKetQuaCongKhaiTuBai, xepHangTuDiem } from "./tai-bao-cao-ho-so";
import { dungBaoCao, dungBaoCaoHtml, type BanTai } from "./tai-bao-cao";

const NGAY = new Date("2026-12-02T03:00:00Z");
const diem = (D: number, I: number, S: number, C: number) => ({ D, I, S, C });
const nguoi = (role: "PARENT" | "STUDENT", d: ReturnType<typeof diem>, o: Record<string, unknown> = {}) => ({
  role,
  fullName: null as string | null,
  birthYear: null as number | null,
  grade: role === "STUDENT" ? "3" : null,
  observedByAdult: false,
  result: { diem: d, maBoDe: role === "PARENT" ? "PH" : "TH", phienBanBoDe: "g1" },
  ...o,
});
const ban = (subjects: BanTai["subjects"]): Pick<BanTai, "createdAt" | "subjects"> => ({ createdAt: NGAY, subjects });

describe("[DISC-HSB-01] dựng hồ sơ từ điểm đã lưu (bài KHÔNG tên, KHÔNG năm sinh)", () => {
  it("bài mới KHÔNG năm sinh, bộ mầm non ⇒ hồ sơ đầy đủ (MN không phụ thuộc tuổi); không bịa tuổi", () => {
    const kq = dungKetQuaCongKhaiTuBai(ban([nguoi("PARENT", diem(70, 40, 30, 20)), nguoi("STUDENT", diem(30, 80, 50, 40), { grade: "MN", result: { diem: diem(30, 80, 50, 40), maBoDe: "MN", phienBanBoDe: "g1" } })]));
    expect(kq).not.toBeNull();
    expect(kq!.hocSinh.ok && kq!.phuHuynh.ok).toBe(true);
    expect(kq!.nhom.map((n) => n.ma)).toEqual(["D", "I", "S", "C"]);
    if (kq!.hocSinh.ok) {
      expect(kq!.hocSinh.diem).toEqual(diem(30, 80, 50, 40));
      expect(kq!.hocSinh.noiBat[0]?.ma).toBe("I");
      expect(kq!.hocSinh.trongNhuTheNao.length).toBeGreaterThan(10); // chữ diễn giải có thật, từ cấu hình engine
    }
    expect(JSON.stringify(kq)).not.toMatch(/undefined|NaN/); // `ratGiongNhau: null` là giá trị hợp lệ của hợp đồng, nên không cấm chữ null
  });
  it.each([["1", "TH"], ["5", "TH"], ["6", "THCS"], ["9", "THCS"], ["12", "THCS"]])("bài KHÔNG năm sinh, lớp %s ⇒ dựng được theo LỨA TƯỜNG MINH (không tuổi giả), khác lứa kia", (lop) => {
    const kq = dungKetQuaCongKhaiTuBai(ban([nguoi("PARENT", diem(70, 40, 30, 20)), nguoi("STUDENT", diem(30, 80, 50, 40), { grade: lop })]));
    expect(kq?.hocSinh.ok).toBe(true);
  });
  it("lứa chữ theo lớp: lớp 5 (TH) và lớp 9 (THCS) cho CHỮ khác nhau với cùng điểm — không rơi ngầm về TH", () => {
    const chu = (lop: string) => JSON.stringify(dungKetQuaCongKhaiTuBai(ban([nguoi("PARENT", diem(70, 40, 30, 20)), nguoi("STUDENT", diem(30, 80, 50, 40), { grade: lop })]))?.hocSinh);
    expect(chu("5")).not.toBe(chu("9"));
  });
  it.each([[null], ["abc"], ["13"], ["0"], [" 5"]])("bài KHÔNG năm sinh và lớp không dùng được (%j) ⇒ null (nói thật «chưa dựng được»), không đoán lứa", (lop) => {
    expect(dungKetQuaCongKhaiTuBai(ban([nguoi("PARENT", diem(70, 40, 30, 20)), nguoi("STUDENT", diem(30, 80, 50, 40), { grade: lop })]))).toBeNull();
  });
  it("bài có năm sinh thật ⇒ dựng được; tuổi tính theo NĂM LÀM BÀI, không theo hôm nay", () => {
    const kq = dungKetQuaCongKhaiTuBai(ban([nguoi("PARENT", diem(70, 40, 30, 20), { fullName: "Mai Giả", birthYear: 1988 }), nguoi("STUDENT", diem(30, 80, 50, 40), { fullName: "Minh Giả", birthYear: 2016 })]));
    expect(kq?.hocSinh.ok).toBe(true);
    expect(JSON.stringify(kq)).not.toContain("Minh Giả"); // hồ sơ hiển thị không mang tên (tên không là đầu vào của diễn giải)
  });
  it("canhBao do W2 lưu trong result được hiển thị lại; bài cũ không có ⇒ rỗng (không bịa)", () => {
    const moi = dungKetQuaCongKhaiTuBai(ban([nguoi("PARENT", diem(70, 40, 30, 20)), nguoi("STUDENT", diem(30, 80, 50, 40), { fullName: "x", birthYear: 2016, result: { diem: diem(30, 80, 50, 40), maBoDe: "QS", phienBanBoDe: "g1", canhBao: ["MAU_THUAN"] } })]));
    expect(moi?.hocSinh.ok && moi.hocSinh.canhBao.length).toBe(1);
    const cu = dungKetQuaCongKhaiTuBai(ban([nguoi("PARENT", diem(70, 40, 30, 20)), nguoi("STUDENT", diem(30, 80, 50, 40), { fullName: "x", birthYear: 2016 })]));
    expect(cu?.hocSinh.ok && cu.hocSinh.canhBao).toEqual([]);
    expect(canhBaoDaLuu({ canhBao: ["KHONG_CO", "MOT_COT"] })).toEqual([]); // giá trị lạ ⇒ bỏ cả, không đoán
    expect(canhBaoDaLuu(null)).toEqual([]);
  });
  it("phổ ĐỀU (điểm bằng nhau) vẫn ra hồ sơ hữu ích: không gán Robot đại diện, không lời khuyên theo một nhóm", () => {
    const kq = dungKetQuaCongKhaiTuBai(ban([nguoi("PARENT", diem(50, 50, 50, 50)), nguoi("STUDENT", diem(50, 50, 50, 50), { birthYear: 2016 })]));
    expect(kq?.hocSinh.ok && kq.hocSinh.loai).toBe("deu");
    expect(kq?.hocSinh.ok && kq.hocSinh.noiBat).toEqual([]);
    expect(kq?.hocSinh.ok && kq.hocSinh.trongNhuTheNao.length).toBeGreaterThan(10);
  });
  it("điểm cực trị (0/100) và pha hai nhóm đều dựng được", () => {
    expect(dungKetQuaCongKhaiTuBai(ban([nguoi("PARENT", diem(100, 0, 0, 0)), nguoi("STUDENT", diem(0, 0, 0, 100), { birthYear: 2016 })]))?.hocSinh.ok).toBe(true);
    const pha = dungKetQuaCongKhaiTuBai(ban([nguoi("PARENT", diem(80, 78, 20, 10)), nguoi("STUDENT", diem(80, 78, 20, 10), { birthYear: 2016 })]));
    expect(pha?.hocSinh.ok && pha.hocSinh.loai).toBe("pha");
  });
  it("bộ mầm non (MN) dùng diễn giải MN", () => {
    const kq = dungKetQuaCongKhaiTuBai(ban([nguoi("PARENT", diem(60, 40, 30, 20)), nguoi("STUDENT", diem(60, 40, 30, 20), { grade: "MN", result: { diem: diem(60, 40, 30, 20), maBoDe: "MN", phienBanBoDe: "g1" } })]));
    expect(kq?.hocSinh.ok).toBe(true);
  });
  it.each([
    ["thiếu phụ huynh", [nguoi("STUDENT", diem(1, 2, 3, 4))]],
    ["thiếu học sinh", [nguoi("PARENT", diem(1, 2, 3, 4))]],
    ["kết quả hỏng", [nguoi("PARENT", diem(1, 2, 3, 4), { result: { diem: "x" } }), nguoi("STUDENT", diem(1, 2, 3, 4))]],
    ["kết quả bị tẩy ({})", [nguoi("PARENT", diem(1, 2, 3, 4)), nguoi("STUDENT", diem(1, 2, 3, 4), { result: {} })]],
  ])("%s ⇒ null (nơi gọi nói thật, KHÔNG vẽ trang trắng)", (_n, subjects) => {
    expect(dungKetQuaCongKhaiTuBai(ban(subjects as BanTai["subjects"]))).toBeNull();
  });
});

describe("[DISC-HSB-02] xếp hạng suy từ điểm đúng quy ước engine", () => {
  it("giảm dần; bằng điểm giữ thứ tự D-I-S-C", () => {
    expect(xepHangTuDiem(diem(10, 30, 20, 40))).toEqual(["C", "I", "S", "D"]);
    expect(xepHangTuDiem(diem(50, 50, 50, 50))).toEqual(["D", "I", "S", "C"]);
    expect(xepHangTuDiem(diem(20, 60, 60, 20))).toEqual(["I", "S", "D", "C"]);
  });
});

describe("[DISC-HSB-03] báo cáo in/tải chịu được bài không tên/năm sinh (nguồn «PDF trắng» cũ)", () => {
  const banTai = (subjects: BanTai["subjects"]): BanTai => ({ downloadTokenHash: null, downloadTokenExpires: null, claimStatus: "PENDING_CLAIM", deletedAt: null, createdAt: NGAY, engineVersion: "e1", subjects });
  it("không tên/năm sinh ⇒ báo cáo vẫn dựng được, HTML không in «null»/«Năm sinh»/«undefined»", () => {
    const bc = dungBaoCao(banTai([nguoi("PARENT", diem(10, 20, 30, 40)), nguoi("STUDENT", diem(40, 30, 20, 10))]) );
    expect(bc).not.toBeNull();
    const html = dungBaoCaoHtml(bc!);
    expect(html).not.toMatch(/null|undefined|Năm sinh/);
    expect(html).toContain("<h2>Phụ huynh</h2>");
    expect(html).toContain("<h2>Học sinh</h2>");
    expect(html).toContain("Lớp 3");
  });
  it("bài cũ có tên + năm sinh: HTML giữ nguyên định dạng cũ", () => {
    const html = dungBaoCaoHtml(dungBaoCao(banTai([nguoi("PARENT", diem(10, 20, 30, 40), { fullName: "Mai Giả", birthYear: 1988 }), nguoi("STUDENT", diem(40, 30, 20, 10), { fullName: "Minh Giả", birthYear: 2016 })]))!);
    expect(html).toContain("<h2>Học sinh: Minh Giả</h2>");
    expect(html).toContain("<p>Năm sinh 2016 · Lớp 3</p>");
  });
  it("thiếu một người ⇒ dungBaoCao null (nơi gọi phải báo lỗi, không in trang trắng)", () => {
    expect(dungBaoCao(banTai([nguoi("PARENT", diem(1, 2, 3, 4))]))).toBeNull();
  });
});

describe("[DISC-HSB-04] báo cáo GIỚI HẠN (Owner 02/12: mọi bài đầy đủ đều có báo cáo) — dựng lại từ bài đã lưu", () => {
  const gioiHan = (maBoDe: string) => ({ loai: "GIOI_HAN", tang: "PHAN_HOA_THAP", lyDo: "TRA_LOI_PHANG", maBoDe, phienBanBoDe: "g1" });
  it("con ở tầng GIỚI HẠN, ba/mẹ đủ ⇒ phía con là báo cáo giới hạn do MÁY CHỦ dựng (không điểm, không Robot), ghép đôi = null", () => {
    const kq = dungKetQuaCongKhaiTuBai(ban([nguoi("PARENT", diem(70, 40, 30, 20)), nguoi("STUDENT", diem(0, 0, 0, 0), { grade: "MN", result: gioiHan("MN") })]));
    expect(kq).not.toBeNull();
    expect(kq!.phuHuynh.ok).toBe(true);
    expect(kq!.hocSinh.ok).toBe(false);
    const hs = kq!.hocSinh as { ok: false; phanLoai?: { loai: string }; gioiHan?: { tieuDe: string; lyDo: string; luuY: string; goiY: unknown[] } };
    expect(hs.phanLoai?.loai).toBe("GIOI_HAN");
    expect(hs.gioiHan?.lyDo.length).toBeGreaterThan(10);
    expect(hs.gioiHan?.goiY).toHaveLength(3);
    expect(kq!.ghepDoi).toBeNull();
    expect(JSON.stringify(kq!.hocSinh)).not.toMatch(/"diem"|"noiBat"/);
  });
  it("cả hai phía giới hạn (bài không có điểm hợp lệ nào) ⇒ VẪN có hồ sơ (không null, không trang trắng)", () => {
    const kq = dungKetQuaCongKhaiTuBai(ban([nguoi("PARENT", diem(0, 0, 0, 0), { result: gioiHan("PH") }), nguoi("STUDENT", diem(0, 0, 0, 0), { grade: "MN", result: gioiHan("MN") })]));
    expect(kq).not.toBeNull();
    expect(kq!.phuHuynh.ok || kq!.hocSinh.ok).toBe(false);
    expect(kq!.ghepDoi).toBeNull();
  });
  it("con giới hạn ở bộ cần lứa (QS) mà không có năm sinh/lớp dùng được ⇒ vẫn dựng được (báo cáo giới hạn không phụ thuộc lứa chữ)", () => {
    const kq = dungKetQuaCongKhaiTuBai(ban([nguoi("PARENT", diem(70, 40, 30, 20)), nguoi("STUDENT", diem(0, 0, 0, 0), { grade: null, result: gioiHan("QS") })]));
    expect(kq?.hocSinh.ok).toBe(false);
  });
});

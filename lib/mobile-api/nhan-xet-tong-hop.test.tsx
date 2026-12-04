// @vitest-environment jsdom
/**
 * [NXTH-*] MOBILE-6 · BE-4 — `GET {sid}/feedback` thêm `tongHop` (tab «Tổng hợp cả khoá»). CỘNG THÊM; dùng lại đúng hàm `tongHop()` của web.
 * Đối chiếu KHÔNG gọi `tongHop` hai lần: số kỳ vọng tính TAY, và component web thật (`NhanXetHocBa`) được dựng trên CÙNG dữ liệu rồi đọc số trên màn.
 * Ca chạy route thật (cách ly gia đình, chế độ học sinh, dữ liệu DB): `[B4-15]` ở tests/mobile-api/xac-thuc.spec.ts.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

const { duLieu } = vi.hoisted(() => ({ duLieu: { hien: null as unknown } }));
vi.mock("@/lib/portal/nhan-xet", () => ({ getNhanXet: vi.fn(async () => duLieu.hien) }));
vi.mock("@/lib/portal/report-card-v2", () => ({ getStudentReportCard: vi.fn(async () => null) }));

import { NhanXetHocBa } from "@/components/portal/nhan-xet-hoc-ba";
import type { NhanXetData } from "@/lib/portal/nhan-xet";
import type { BuoiNX, PhieuView } from "@/lib/portal/nhan-xet-thuan";

import { layNhanXet } from "./dich-vu/nhan-xet";
import type { MaHocVienDaKiem } from "./so-huu";

afterEach(cleanup);

const phieu = (n: number, deXuat: string | null): PhieuView => ({
  chamLuc: "31/10 21:05",
  giaoVien: "Cô giáo thử",
  // `noiBo` giả một trường nội bộ lọt vào dữ liệu nguồn — DTO chọn từng trường nên KHÔNG được ra app.
  chung: [{ nhan: null, text: `Đánh giá chung buổi ${n}`, noiBo: "KHONG-DUOC-LO" } as never],
  deXuat,
  nhom: [],
  soTieuChi: 0,
});
const buoi = (n: number, o: Partial<BuoiNX>): BuoiNX => ({
  id: `s${n}`, n, ngay: `T7 0${n}/10`, ten: `Bài ${n}`, hocPhan: "HP1", kieu: "phieu", moi: false, vangGhi: null, canBu: false, phieu: null, muc: null, ...o,
});
/** Bốn phiếu, mức 1 = tốt nhất. kt-cu 4,4,4,2 (tiến bộ) · kn-mem 5,5,5,3 (tiến bộ) · kn-st 1,1,1,3 (giảm) · kt-moi 3,3,3,3 (giữ) · kn-pb chỉ một lần 5 (không có xu hướng). */
const coPhieu = (n: number, muc: Record<string, number>, deXuat: string | null = null) => buoi(n, { phieu: phieu(n, deXuat), muc });
const BUOI: BuoiNX[] = [
  // cố ý KHÔNG xếp theo `n` — hàm phải tự xếp
  coPhieu(4, { "kt-cu": 2, "kt-moi": 3, "kn-st": 3, "kn-mem": 3 }, "Đề xuất sau buổi 4"),
  coPhieu(1, { "kt-cu": 4, "kt-moi": 3, "kn-st": 1, "kn-mem": 5, "kn-pb": 5 }),
  coPhieu(2, { "kt-cu": 4, "kt-moi": 3, "kn-st": 1, "kn-mem": 5 }, "Đề xuất sau buổi 2"),
  coPhieu(3, { "kt-cu": 4, "kt-moi": 3, "kn-st": 1, "kn-mem": 5 }),
  buoi(5, { kieu: "cho-phieu" }),
  buoi(6, { kieu: "vang", vangGhi: "Vắng có phép ngày 06/10. Buổi này đang chờ chọn giờ học bù.", canBu: true }),
  buoi(7, { kieu: "chua" }),
];
const DU_LIEU: NhanXetData = {
  tenCon: "Bé Thử", tenKhoa: "Khoá thử", tenLop: "Lớp thử", buoi: BUOI,
  diHoc: { tieuDe: "Đi học", phu: "Vắng 1 buổi — chờ chọn giờ bù", mauSo: 6 } as NhanXetData["diHoc"],
  coMat: 5, tong: 7, daQua: 6, canBuSo: [6], baiVe: { nop: 0, tong: 0, chuaNop: 0 }, coBaiTap: false, hocBa: null,
};
const goiApi = async () => {
  duLieu.hien = DU_LIEU;
  return layNhanXet("hs-thu" as MaHocVienDaKiem, new Date("2026-11-29T03:00:00Z"));
};

describe("[NXTH] tổng hợp nhận xét cho app", () => {
  it("[NXTH-01] 🔴 số tính tay: phiếu/có mặt, tiến bộ/giảm, mạnh/yếu, cột, xu hướng, đề xuất mới nhất trước", async () => {
    const th = (await goiApi()).tongHop;
    expect([th.soPhieu, th.soCoMat, th.tienBo, th.giam, th.soDeXuat]).toEqual([4, 5, 2, 1, 2]);
    expect(th.cot).toEqual([1, 2, 3, 4, 6].map((n) => ({ buoiId: `s${n}`, n })));
    expect(th.hang).toHaveLength(9);
    expect(Object.fromEntries(th.hang.map((h) => [h.id, h.xh]).filter(([, x]) => x !== null))).toEqual({ "kt-cu": "tang", "kn-mem": "tang", "kn-st": "giam", "kt-moi": "giu" });
    expect(th.manh).toEqual({ ten: "Sáng tạo (Creativity)", tb: "4,5" });
    expect(th.yeu).toEqual({ ten: "Tư duy phản biện (Critical Thinking)", tb: "1,0" });
    expect(th.deXuat).toEqual([
      { buoiId: "s4", n: 4, ngay: "T7 04/10", text: "Đề xuất sau buổi 4" },
      { buoiId: "s2", n: 2, ngay: "T7 02/10", text: "Đề xuất sau buổi 2" },
    ]);
    expect(th.chung.map((c) => [c.n, c.ten, c.chung])).toEqual([4, 3, 2, 1].map((n) => [n, `Bài ${n}`, [{ nhan: null, text: `Đánh giá chung buổi ${n}` }]]));
    const ktCu = th.hang.find((h) => h.id === "kt-cu")!;
    expect(ktCu.o).toEqual([
      { loai: "muc", muc: 4, vach: 2, buoiId: "s1", n: 1 },
      { loai: "muc", muc: 4, vach: 2, buoiId: "s2", n: 2 },
      { loai: "muc", muc: 4, vach: 2, buoiId: "s3", n: 3 },
      { loai: "muc", muc: 2, vach: 4, buoiId: "s4", n: 4 },
      { loai: "vang", buoiId: "s6", n: 6 },
    ]);
    expect(th.hang.find((h) => h.id === "kn-pb")!.o.map((x) => x.loai)).toEqual(["muc", "trong", "trong", "trong", "vang"]);
  });

  it("[NXTH-02] 🔴 KHỚP WEB: dựng tab «Tổng hợp cả khoá» của cổng phụ huynh trên cùng dữ liệu, đọc số trên màn rồi so với API", async () => {
    const th = (await goiApi()).tongHop;
    const { container } = render(<NhanXetHocBa d={DU_LIEU} />);
    fireEvent.click(screen.getByRole("tab", { name: "Tổng hợp cả khoá" }));
    const the = (nhan: string) => screen.getByText(nhan).parentElement!.querySelector("b")!.textContent;
    expect(the("Phiếu nhận xét đã nhận")).toBe(`${th.soPhieu} / ${th.soCoMat}`);
    expect(the("Tiêu chí tiến bộ")).toBe(`${th.tienBo} / ${th.hang.length}`);
    expect(the("Tiêu chí giảm")).toBe(`${th.giam} / ${th.hang.length}`);
    expect(the("Đề xuất của thầy cô")).toBe(String(th.soDeXuat));
    expect(the("MẠNH NHẤT")).toBe(`${th.manh!.ten} — trung bình ${th.manh!.tb}/5 vạch`);
    expect(the("CẦN CỐ GẮNG THÊM")).toBe(`${th.yeu!.ten} — trung bình ${th.yeu!.tb}/5 vạch`);
    const dauCot = [...container.querySelectorAll("thead th")].map((x) => x.textContent);
    expect(dauCot).toEqual(["Tiêu chí", ...th.cot.map((c) => `B${c.n}`), "Xu hướng*"]);
    expect([...container.querySelectorAll("tbody th")].map((x) => x.textContent)).toEqual(th.hang.map((h) => `${h.nhom} · ${h.ten}`));
    expect([...container.querySelectorAll('button[aria-label^="Mở buổi "]')].slice(-th.deXuat.length).map((x) => x.textContent)).toEqual(th.deXuat.map((x) => `B${x.n}`));
    for (const x of th.deXuat) expect(screen.getByText(x.text)).toBeTruthy();
    expect([...container.querySelectorAll("summary")].map((x) => x.textContent)).toEqual(th.chung.map((c) => `Buổi ${c.n} · ${c.ngay} · ${c.ten}`));
  });

  it("[NXTH-03] 🔴 giữ lọc chữ hướng dẫn + DTO chọn từng trường: không lọt cụm «chờ chọn giờ», không lọt trường nội bộ, đúng tập khoá", async () => {
    const dto = await goiApi();
    const chuoi = JSON.stringify(dto);
    expect(JSON.stringify(DU_LIEU), "đối chứng: nguồn THẬT SỰ có cụm hướng dẫn và trường nội bộ").toMatch(/chờ chọn giờ[\s\S]*KHONG-DUOC-LO|KHONG-DUOC-LO[\s\S]*chờ chọn giờ/);
    expect(chuoi).not.toContain("chờ chọn giờ");
    expect(chuoi).not.toContain("KHONG-DUOC-LO");
    const th = dto.tongHop;
    expect(Object.keys(th)).toEqual(["soPhieu", "soCoMat", "tienBo", "giam", "soDeXuat", "cot", "hang", "manh", "yeu", "deXuat", "chung"]);
    for (const h of th.hang) expect(Object.keys(h)).toEqual(["id", "nhom", "ten", "o", "xh"]);
    // trường cũ của phản hồi không đổi
    expect(Object.keys(dto)).toEqual(["tenKhoa", "tenLop", "buoi", "diHoc", "coMat", "tong", "daQua", "canBuSo", "tongHop"]);
  });

  it("[NXTH-04] chưa có phiếu nào ⇒ khối vẫn có mặt: số 0, `manh`/`yeu` = null, danh sách rỗng", async () => {
    duLieu.hien = { ...DU_LIEU, buoi: [buoi(1, { kieu: "chua" })] };
    const th = (await layNhanXet("hs-thu" as MaHocVienDaKiem)).tongHop;
    expect([th.soPhieu, th.soCoMat, th.tienBo, th.giam, th.soDeXuat, th.cot, th.manh, th.yeu, th.deXuat, th.chung]).toEqual([0, 0, 0, 0, 0, [], null, null, [], []]);
  });
});

// @vitest-environment node
/** [TBH-*] Icon / gom ngày / nhãn giờ của trang Thông báo khu học tập. */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { bieuTuongThongBao, gomTheoNgay, nhanGio } from "./thong-bao-hien-thi";
import { noiDungKetQuaCham } from "./thong-bao-nguoi-hoc";

const it0 = (title: string, groupKey = "system", href: string | null = null) => bieuTuongThongBao({ title, groupKey, href });

describe("[TBH-01] icon theo loại — neo vào hàm SINH tiêu đề thật", () => {
  it("trả về sửa / đã chấm đạt / đã chấm chưa đạt (chữ lấy từ noiDungKetQuaCham, không gõ tay)", () => {
    const tra = noiDungKetQuaCham({ tenBai: "B", traVeSua: true, dat: null, tong: null, toiDa: null });
    const dat = noiDungKetQuaCham({ tenBai: "B", traVeSua: false, dat: true, tong: 10, toiDa: 12 });
    const truot = noiDungKetQuaCham({ tenBai: "B", traVeSua: false, dat: false, tong: 4, toiDa: 12 });
    expect(it0(tra.title).loai).toBe("tra-ve");
    expect(it0(dat.title).loai).toBe("dau-tich");
    expect(it0(truot.title).loai).toBe("dau-tich");
  });
  it("chứng nhận theo href; nới hạn theo chữ trong thongBaoGiaHan (đọc thẳng tệp sinh)", () => {
    expect(it0('Bạn được cấp chứng nhận khoá "X"', "system", "/elearning/chung-nhan-cua-toi/SR-1").loai).toBe("chung-nhan");
    const nguon = readFileSync(join(process.cwd(), "lib/elearning/thong-bao-nguoi-hoc.ts"), "utf8");
    expect(nguon).toContain("được nới đến"); // chữ mà bộ nhận diện phụ thuộc — đổi ở đây phải đổi cả bên kia
    expect(it0('Hạn khoá "X" được nới đến 13/11/2026').loai).toBe("lich");
  });
  it("không nhận ra ⇒ theo NHÓM (đến hạn = đồng hồ, việc mới = sách), còn lại = chuông; đối chứng: tiêu đề lạ KHÔNG thành icon đặc biệt", () => {
    expect(it0("Khoá còn 3 ngày", "due_date").loai).toBe("dong-ho");
    expect(it0("Bạn được giao khoá", "new_task").loai).toBe("sach");
    expect(it0("Gì đó", "system").loai).toBe("chuong");
    expect(it0("Gì đó", "system", "/elearning/hoc/abc").loai).toBe("chuong"); // href khoá học thường ≠ chứng nhận
  });
});

describe("[TBH-02] gom ngày + nhãn giờ (giờ VN)", () => {
  const NOW = new Date("2026-12-05T05:00:00.000Z"); // 12:00 VN ngày 05/12
  it("«Hôm nay» trước «Trước đó», giữ thứ tự; nhóm rỗng không xuất hiện", () => {
    const ds = [
      { id: "a", createdAt: "2026-12-05T01:00:00.000Z" }, // 08:00 VN, hôm nay
      { id: "b", createdAt: "2026-12-04T17:30:00.000Z" }, // 00:30 VN 05/12 ⇒ vẫn HÔM NAY (UTC còn 04/12)
      { id: "c", createdAt: "2026-11-02T03:00:00.000Z" },
    ];
    const g = gomTheoNgay(ds, NOW);
    expect(g.map((x) => [x.nhan, x.muc.map((m) => m.id)])).toEqual([["Hôm nay", ["a", "b"]], ["Trước đó", ["c"]]]);
    expect(gomTheoNgay([ds[2]!], NOW).map((x) => x.nhan)).toEqual(["Trước đó"]);
    expect(gomTheoNgay([], NOW)).toEqual([]);
  });
  it("nhãn giờ: cùng ngày VN ⇒ HH:mm; khác ngày ⇒ dd/MM", () => {
    expect(nhanGio("2026-12-05T01:00:00.000Z", NOW)).toBe("08:00");
    expect(nhanGio("2026-11-02T03:00:00.000Z", NOW)).toBe("02/11");
  });
});

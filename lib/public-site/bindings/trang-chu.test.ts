// PS-v3 — binding trang chủ: dựng DTO từ nguồn thật, không bịa số, thứ tự đúng Figma.
import { describe, expect, it } from "vitest";
import { NOI_DUNG_KHOA } from "@/components/public/khoa-hoc/noi-dung-khoa";
import { BO_ROBOT, chuoiGiaThe, dungCauHoi, dungGiaTrangChu } from "@/components/public/home/home-thuan";
import { SATA_ROBO_PHONE } from "@/lib/locations";
import { dungBoRobot, dungHoiDap, dungKhoaTheoLop, dungLienHe } from "./trang-chu";

const CO_GIA = dungGiaTrangChu([
  { slug: "sata1", price: 2_400_000, isPublished: true },
  { slug: "sata3", price: 10_560_000, isPublished: true },
  { slug: "sata4", price: 12_000_000, isPublished: true },
  { slug: "sata5", price: 13_200_000, isPublished: true },
]);
const KHONG_GIA = dungGiaTrangChu([]);

describe("[PUB3-BD-01] khoá theo lớp", () => {
  it("[PUB3-BD-01a] sáu tab đúng thứ tự Figma, mỗi tab một khoá có thật; tên/mô tả/điểm nổi lấy từ nội dung khoá", () => {
    const k = dungKhoaTheoLop(chuoiGiaThe(CO_GIA), NOI_DUNG_KHOA);
    expect(k.map((x) => x.nhanTab)).toEqual(["Lớp 1–2", "Lớp 3–4", "Lớp 5", "Lớp 6–7", "Lớp 8", "Luyện thi"]);
    expect(k.map((x) => x.slug)).toEqual(["sata3", "sata4", "sata5", "sata6", "sata7", "combo-sata1-sata2"]);
    expect(k[0]).toMatchObject({ ten: "Sata3 · Ươm mầm tài năng", moTa: NOI_DUNG_KHOA.sata3!.moTa });
    expect(k[0]!.diemNoi).toEqual(NOI_DUNG_KHOA.sata3!.kyNang.slice(0, 3));
    expect(k[5]!.ten).toBe("Combo Sata1 + Sata2");
  });

  it("[PUB3-BD-01b] giá = đúng chuỗi của trang chủ V2 (học phí năm / 12; combo = trọn khoá); Sata6, Sata7 chưa có nguồn giá ⇒ null", () => {
    const k = dungKhoaTheoLop(chuoiGiaThe(CO_GIA), NOI_DUNG_KHOA);
    expect(k[0]!.gia).toEqual({ so: "880.000đ", don: "mỗi tháng · 4 buổi" });
    expect(k[1]!.gia?.so).toBe("1.000.000đ");
    expect(k[2]!.gia?.so).toBe("1.100.000đ");
    expect(k[3]!.gia).toBeNull();
    expect(k[4]!.gia).toBeNull();
    expect(k[5]!.gia).toEqual({ so: "2.400.000đ", don: "trọn khoá" });
  });

  it("[PUB3-BD-01c] không có giá thật (DB lỗi / học phí đang ẩn) ⇒ MỌI tab gia = null, không số nào lọt ra", () => {
    const k = dungKhoaTheoLop(chuoiGiaThe(KHONG_GIA), NOI_DUNG_KHOA);
    expect(k.every((x) => x.gia === null)).toBe(true);
    expect(JSON.stringify(k)).not.toMatch(/\d{1,3}\.\d{3}đ/);
    expect(k[0]!.nhanLienHe).toBe("Liên hệ trung tâm");
  });

  it("[PUB3-BD-01d] thiếu nội dung khoá ⇒ ném lỗi lập trình (không vẽ thẻ rỗng)", () => {
    expect(() => dungKhoaTheoLop(chuoiGiaThe(CO_GIA), {})).toThrow(/thiếu nội dung khoá/);
  });
});

describe("[PUB3-BD-02] bộ robot, hỏi đáp, liên hệ", () => {
  it("[PUB3-BD-02a] ba bộ Alpha / Beta / Intel với số mô hình đúng BO_ROBOT; mã ảnh là tên tệp thật", () => {
    const b = dungBoRobot(BO_ROBOT);
    expect(b.map((x) => [x.nhanTab, x.moHinh.length])).toEqual([["Alpha Set", 6], ["Beta Set", 4], ["Intel Set", 6]]);
    expect(b[0]!.moHinh[0]).toEqual({ ten: "Khủng long", kyNang: "Cơ cấu tay quay", anh: "a666ac3e1e338d2186c3c7704b0fa511" });
  });

  it("[PUB3-BD-02b] hỏi đáp: sáu câu theo thứ tự Figma, câu «bộ robot» chèn trước «nghỉ một buổi» và đáp ghép từ BO_ROBOT", () => {
    const h = dungHoiDap(dungCauHoi(CO_GIA), BO_ROBOT);
    expect(h.map((x) => x.hoi)).toEqual([
      "Con có được học thử 1-1 miễn phí không?",
      "Con học lớp mấy thì vào khoá nào?",
      "Học phí đóng thế nào?",
      "Sata Robo cam kết hoàn tiền ra sao?",
      "Con học bằng bộ robot nào?",
      "Con nghỉ một buổi thì sao?",
    ]);
    expect(h[4]!.dap).toContain("Alpha Set: Sata3 · Lớp 1–2.");
    expect(h[2]!.dap).toContain("880.000đ");
  });

  it("[PUB3-BD-02c] học phí hỏi đáp: không có giá ⇒ KHÔNG nêu số, chỉ mời gọi", () => {
    const hp = dungHoiDap(dungCauHoi(KHONG_GIA), BO_ROBOT)[2]!.dap;
    expect(hp).not.toMatch(/\d{1,3}\.\d{3}đ/);
    expect(hp).toContain(SATA_ROBO_PHONE.hien);
  });

  it("[PUB3-BD-02d] liên hệ: cơ sở từ lib/locations (địa chỉ nguyên văn), SĐT, giờ truyền vào", () => {
    const l = dungLienHe("T3 - CN: 8:00 - 21:00");
    expect(l.coSo).toEqual([
      { ten: "Cơ sở 1 · Nguyễn Hữu Thọ", diaChi: "211 Nguyễn Hữu Thọ, Đà Nẵng" },
      { ten: "Cơ sở 2 · Hoàng Diệu", diaChi: "114 Hoàng Diệu, Đà Nẵng" },
    ]);
    expect(l).toMatchObject({ gio: "T3 - CN: 8:00 - 21:00", sdtHien: "0837.312.860", sdtTho: "0837312860", zalo: "https://zalo.me/0837312860" });
  });
});

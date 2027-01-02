// PS-v3 — [PUB3-TM-06] trạng thái bổ sung theo kiểm kê Figma 01/12 (Order Summary, Cart Item, Online Learner Option): thành phần THUẦN, mọi con số / học viên là DTO.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ChonHocVien } from "./chon-hoc-vien";
import { GioHangView, type DongGioDto, type TomTatDto } from "./gio-hang-view";

const dong = (o: Partial<DongGioDto> = {}): DongGioDto => ({ id: "a", ten: "Khoá A", href: "/khoa-online/a", nhan: "Khoá online · 6 tháng", gia: { hien: "490.000đ", goc: null }, ...o });
const tomTat = (o: Partial<TomTatDto> = {}): TomTatDto => ({ tamTinh: "490.000đ", soDong: "1 sản phẩm", ghiChu: ["Giá cuối do hệ thống tính khi thanh toán."], ...o });
const ve = (d: DongGioDto[], t: TomTatDto, extra: { nhanThanhToan?: string; hrefThanhToan?: string | null } = {}) =>
  renderToStaticMarkup(<GioHangView trangThai="co-hang" dong={d} tomTat={t} hrefThanhToan={extra.hrefThanhToan === undefined ? "/thanh-toan" : extra.hrefThanhToan} nhanThanhToan={extra.nhanThanhToan} />);

describe("[PUB3-TM-06] Order Summary", () => {
  it("[PUB3-TM-06a] ô nhập mã: «Chưa có mã» (rỗng) và «Mã sai» (aria-invalid + câu lỗi cụ thể, role=alert); không mã ⇒ không có ô", () => {
    const rong = ve([dong()], tomTat({ nhapMa: { giaTri: "" } }));
    expect(rong).toContain("Mã khuyến mãi");
    expect(rong).toContain("Áp dụng");
    expect(rong).not.toContain("aria-invalid");
    const sai = ve([dong()], tomTat({ nhapMa: { giaTri: "SAI", loi: "Mã SAI không áp dụng được." } }));
    expect(sai).toContain('aria-invalid="true"');
    expect(sai).toContain("Mã SAI không áp dụng được.");
    expect(ve([dong()], tomTat())).not.toContain("Áp dụng");
  });
  it("[PUB3-TM-06b] nhiều khuyến mãi: mỗi mã một khối, theo thứ tự DTO", () => {
    const html = ve([dong()], tomTat({ khuyenMai: [{ ma: "MA-1", moTa: "mô tả 1" }, { ma: "MA-2", moTa: "mô tả 2" }] }));
    expect(html.indexOf("MA-1")).toBeGreaterThan(-1);
    expect(html.indexOf("MA-2")).toBeGreaterThan(html.indexOf("MA-1"));
  });
  it("[PUB3-TM-06c] đang tính lại: khung xương + dòng trạng thái, KHÔNG có số tiền, nút chính bị khoá (không liên kết)", () => {
    const html = ve([dong()], tomTat({ dangTinhLai: true }));
    expect(html).toContain("Đang tính lại tổng");
    expect(html).not.toContain("Tạm tính");
    expect(html).toMatch(/<button[^>]*disabled/);
    expect(html).not.toContain('href="/thanh-toan"');
  });
  it("[PUB3-TM-06d] chưa đăng nhập: nút chính theo `nhanThanhToan` + đích do người gọi đưa; còn dòng phải xử lý ⇒ «Sửa n dòng để thanh toán» (khoá)", () => {
    const dn = ve([dong()], tomTat(), { nhanThanhToan: "Đăng nhập để thanh toán", hrefThanhToan: "/login" });
    expect(dn).toContain("Đăng nhập để thanh toán");
    expect(dn).toContain('href="/login"');
    const sua = ve([dong({ canXuLy: "Tạm ngừng bán." }), dong({ id: "b", chonHocVien: { nhan: "Chọn học viên", loi: "Chưa chọn." } })], tomTat());
    expect(sua).toContain("Sửa 2 dòng để thanh toán");
    expect(sua).toMatch(/<button[^>]*disabled/);
  });
});

describe("[PUB3-TM-07] Cart Item", () => {
  it("[PUB3-TM-07a] chưa chọn học viên: nút «Chọn học viên» + câu hướng dẫn role=alert; khoá nút thanh toán", () => {
    const html = ve([dong({ chonHocVien: { nhan: "Chọn học viên", loi: "Chưa chọn học viên nhận quyền học." } })], tomTat());
    expect(html).toContain("Chọn học viên");
    expect(html).toContain("Chưa chọn học viên nhận quyền học.");
    expect(html).not.toContain('href="/thanh-toan"');
  });
  it("[PUB3-TM-07b] đã sở hữu (canXuLy do DTO) và đang cập nhật: dòng mờ, thay giá bằng «Đang tính lại»", () => {
    const so = ve([dong({ canXuLy: "Học viên đã có khoá này." })], tomTat());
    expect(so).toContain("Học viên đã có khoá này.");
    const cn = ve([dong({ dangCapNhat: true })], tomTat());
    expect(cn).toContain("data-dang-cap-nhat");
    expect(cn).toContain("Đang tính lại");
    expect(cn).not.toContain("490.000đ</span>");
  });
});

describe("[PUB3-TM-08] Online Learner Option", () => {
  const ds = [
    { id: "1", ten: "HV Một", vietTat: "H1", phu: "Lớp 5 · chưa có khoá này", daChon: true },
    { id: "2", ten: "HV Hai", vietTat: "H2", phu: "Lớp 3 · chưa có khoá này" },
    { id: "3", ten: "HV Ba", vietTat: "H3", phu: "đã có khoá", daCoKhoa: true },
  ];
  const html = renderToStaticMarkup(<ChonHocVien tieuDe="Chọn học viên nhận khoá" nhom="n" ds={ds} nhanDaCo="Đã có" themHoSo={{ nhan: "Thêm hồ sơ con", phu: "p", href: "/portal" }} />);
  it("[PUB3-TM-08a] mỗi học viên là radio thật cùng nhóm; chỉ một được chọn sẵn; học viên đã có khoá bị vô hiệu + nhãn «Đã có»", () => {
    expect(html.match(/type="radio"/g)).toHaveLength(3);
    expect(html.match(/name="n"/g)).toHaveLength(3);
    expect(html.match(/checked=""/g)).toHaveLength(1);
    expect(html.match(/disabled=""/g)).toHaveLength(1);
    expect(html).toContain("Đã có");
  });
  it("[PUB3-TM-08b] «Thêm hồ sơ con» là liên kết thật khi có đường dẫn; null ⇒ không vẽ; không lộ id học viên ra URL", () => {
    expect(html).toContain('href="/portal"');
    expect(renderToStaticMarkup(<ChonHocVien tieuDe="t" nhom="n" ds={ds} nhanDaCo="Đã có" themHoSo={null} />)).not.toContain("Thêm hồ sơ con");
    expect(html).not.toMatch(/href="[^"]*(studentId|\?id=)/);
  });
});

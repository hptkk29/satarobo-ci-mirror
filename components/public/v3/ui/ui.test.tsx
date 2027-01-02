// PS-v3 N-3 — primitive: Nut (button), Chip, ONhap. Chỉ khẳng định thứ trình duyệt và trình đọc màn hình dựa vào.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Chip } from "./nhan";
import { Nut } from "./nut";
import { ONhap } from "./o-nhap";

const ve = (el: React.ReactElement) => renderToStaticMarkup(el);

describe("[PUB3-UI-01] Nut dạng button", () => {
  it("[PUB3-UI-01a] mặc định type=button, không bao giờ vô tình là submit", () => {
    expect(ve(<Nut>Gửi</Nut>)).toMatch(/^<button type="button" class="pub-nut pub-nut--chinh">/);
  });
  it("[PUB3-UI-01b] type=submit và disabled được truyền xuống; kieu phu đổi lớp", () => {
    const s = ve(
      <Nut type="submit" kieu="phu" disabled>
        Gửi
      </Nut>,
    );
    expect(s).toContain('type="submit"');
    expect(s).toContain("disabled");
    expect(s).toContain("pub-nut--phu");
  });
  it("[PUB3-UI-01c] mũi tên chỉ trang trí (aria-hidden)", () => {
    expect(ve(<Nut muiTen>Tiếp</Nut>)).toMatch(/<svg[^>]*aria-hidden="true"/);
  });
  it("[PUB3-UI-01d] có href ⇒ là liên kết, không phải button", () => {
    const s = ve(<Nut href="/khoa-hoc">Xem</Nut>);
    expect(s).toContain("<a ");
    expect(s).not.toContain("<button");
  });
});

describe("[PUB3-UI-02] Chip", () => {
  it("[PUB3-UI-02a] đang chọn ⇒ aria-current; không chọn ⇒ không có thuộc tính", () => {
    expect(ve(<Chip href="/a" chu="A" dangChon />)).toContain('aria-current="true"');
    expect(ve(<Chip href="/a" chu="A" />)).not.toContain("aria-current");
  });
});

describe("[PUB3-UI-03] ONhap", () => {
  it("[PUB3-UI-03a] nhãn gắn đúng ô bằng htmlFor = id", () => {
    const s = ve(<ONhap id="ho-ten" nhan="Họ tên" />);
    expect(s).toContain('<label for="ho-ten"');
    expect(s).toContain('id="ho-ten"');
  });
  it("[PUB3-UI-03b] gợi ý ⇒ aria-describedby trỏ đúng phần tử gợi ý, không aria-invalid", () => {
    const s = ve(<ONhap id="sdt" nhan="SĐT" goiY="10 số" />);
    expect(s).toContain('aria-describedby="sdt-goi-y"');
    expect(s).toContain('id="sdt-goi-y"');
    expect(s).not.toContain("aria-invalid");
  });
  it("[PUB3-UI-03c] lỗi ⇒ aria-invalid + aria-describedby trỏ câu lỗi (ưu tiên hơn gợi ý)", () => {
    const s = ve(<ONhap id="sdt" nhan="SĐT" goiY="10 số" loi="Thiếu số" />);
    expect(s).toContain('aria-invalid="true"');
    expect(s).toContain('aria-describedby="sdt-loi"');
    expect(s).toContain('id="sdt-loi"');
    expect(s).not.toContain("sdt-goi-y");
  });
  it("[PUB3-UI-03d] required ⇒ dấu * ẩn khỏi trình đọc, ô vẫn required", () => {
    const s = ve(<ONhap id="a" nhan="A" required />);
    expect(s).toMatch(/<span class="pub-o-sao" aria-hidden="true">\*<\/span>/);
    expect(s).toMatch(/<input[^>]*required/);
  });
});

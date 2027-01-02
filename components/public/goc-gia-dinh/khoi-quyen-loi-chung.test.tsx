// [HF4-QLC] Khối quyền lợi dùng chung: mục đích luôn hiện cạnh form, không có lối in/tải, khám phá quà tắt được (cảnh báo đỏ).
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { BoCucTomTatQuyenLoi, KhoiQuyenLoiChung } from "./khoi-quyen-loi-chung";

const dung = (khamPha?: boolean) =>
  renderToStaticMarkup(
    <KhoiQuyenLoiChung nguon="disc" tieuDe="Nhận hồ sơ đầy đủ qua email" mucDich="Email chỉ dùng để gửi hồ sơ này." quyenLoi={["Hồ sơ đầy đủ của con"]} khamPha={khamPha}>
      <form data-testid="form-cua-chuc-nang" />
    </KhoiQuyenLoiChung>,
  );

describe("[HF4-QLC] KhoiQuyenLoiChung", () => {
  it("[HF4-QLC-01] dựng form của chức năng + mục đích + quyền lợi thật", () => {
    const html = dung();
    expect(html).toContain('data-testid="form-cua-chuc-nang"');
    expect(html).toContain("Email chỉ dùng để gửi hồ sơ này.");
    expect(html).toContain("Hồ sơ đầy đủ của con");
    expect(html).toContain('data-testid="khoi-kham-pha-qua"');
  });
  it("[HF4-QLC-02] không có nút In/PDF/tải, không có banner đã nhận quà", () => {
    const html = dung();
    expect(html).not.toMatch(/In hoặc lưu|PDF|Tải về|đã nhận quà ở trang này|Mở quà đã nhận/);
  });
  it("[HF4-QLC-03] khamPha=false ⇒ không quảng bá quà (cảnh báo đỏ Sức khỏe)", () => {
    expect(dung(false)).not.toContain('data-testid="khoi-kham-pha-qua"');
  });
  it("[HF4-QLC-04] bố cục tóm tắt + quyền lợi: tóm tắt trước, khối quyền lợi ngay sau trong DOM", () => {
    const html = renderToStaticMarkup(<BoCucTomTatQuyenLoi tomTat={<p>TOM_TAT</p>} quyenLoi={<p>QUYEN_LOI</p>} />);
    expect(html.indexOf("TOM_TAT")).toBeLessThan(html.indexOf("QUYEN_LOI"));
  });
});

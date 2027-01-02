// @vitest-environment jsdom
// Owner 05/12 «Media Safety Closure» mục 1: bốn ảnh nghi chưa duyệt KHÔNG được vẽ ra trang công khai qua bất kỳ đường nào
// (`PubAnh` V3 + khung V2 dự phòng, `Anh` của trang khoá học V2). Chỗ chưa có ảnh đã duyệt ⇒ ô giữ chỗ trung tính.
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { PubAnh } from "./pub-anh";
import { PubAnhGhiDeProvider } from "./pub-anh-ghi-de";
import { Anh } from "@/components/public/khoa-hoc/anh";
import { ANH_KHOA_HOC } from "@/components/public/khoa-hoc/anh-khoa-hoc";
import { ANH_GIU_CHO, ANH_NGHI_CHUA_DUYET } from "@/lib/pub-anh/anh-nghi";
import { ANH_NGHI_CHUA_DUYET as TU_VI_TRI_THUAN } from "@/lib/pub-anh/vi-tri-thuan";

const NGHI = [...ANH_NGHI_CHUA_DUYET];
const thuocTinh = (img: Element) => [img.getAttribute("src"), img.getAttribute("srcset"), img.getAttribute("alt")].map((x) => decodeURIComponent(x ?? "")).join(" ");

describe("[ANG-PH] ảnh nghi chưa duyệt — ô giữ chỗ ở trang công khai", () => {
  afterEach(cleanup);

  it("[ANG-PH-01] đủ 4 mã; Admin và trang dùng CÙNG một tập", () => {
    expect(NGHI).toHaveLength(4);
    expect(TU_VI_TRI_THUAN).toBe(ANH_NGHI_CHUA_DUYET);
  });

  it.each(NGHI)("[ANG-PH-02] PubAnh %s (không ảnh thay): src/srcset/alt không chứa mã; là ô giữ chỗ, giữ data-vt + style + class", (id) => {
    const { container } = render(
      <PubAnh id={id} vt="thu/khu/o" alt="Hội trường thi đấu đông kín học sinh" sizes="300px" className="lop-cu" style={{ objectFit: "cover" }} priority />,
    );
    const img = container.querySelector("img")!;
    expect(thuocTinh(img)).not.toContain(id.slice(0, 8));
    expect(img.getAttribute("src")).toBe(ANH_GIU_CHO.src);
    expect(img.getAttribute("alt")).toBe(ANH_GIU_CHO.alt);
    expect(img.hasAttribute("data-anh-giu-cho")).toBe(true);
    expect(img.getAttribute("data-vt")).toBe("thu/khu/o");
    expect(img.className).toContain("lop-cu");
    expect(img.getAttribute("style")).toContain("object-fit: cover");
  });

  it("[ANG-PH-03] chỗ đã có ảnh admin xuất bản (theo vị trí hoặc theo mã) ⇒ ảnh đó thắng, không vẽ ô giữ chỗ", () => {
    const [a, b] = NGHI;
    const g = (u: string) => ({ url: u, w: 900, h: 600 });
    const { container } = render(
      <PubAnhGhiDeProvider ghiDe={{ [b]: g("https://cdn.satarobo.vn/uploads/images/2026-12/anh-public-ma.webp") }} ghiDeViTri={{ "thu/vt": g("https://cdn.satarobo.vn/uploads/images/2026-12/anh-public-vt.webp") }}>
        <PubAnh id={a} vt="thu/vt" alt="x" sizes="300px" />
        <PubAnh id={a} vt="thu/khac" alt="y" sizes="300px" />
        <PubAnh id={b} alt="z" sizes="300px" />
      </PubAnhGhiDeProvider>,
    );
    const [vt, khac, ma] = [...container.querySelectorAll("img")];
    expect(thuocTinh(vt)).toContain("anh-public-vt");
    expect(khac.getAttribute("src")).toBe(ANH_GIU_CHO.src);
    expect(thuocTinh(ma)).toContain("anh-public-ma");
  });

  it("[ANG-PH-04] Anh (trang khoá học) với mã nghi có tệp ở public/images/khoa-hoc ⇒ ô giữ chỗ", () => {
    const coTep = NGHI.filter((id) => ANH_KHOA_HOC[id]);
    expect(coTep.length).toBeGreaterThan(0);
    for (const id of coTep) {
      const { container, unmount } = render(<Anh h={id} alt="Ảnh lớp học" sizes="300px" />);
      const img = container.querySelector("img")!;
      expect(thuocTinh(img)).not.toContain(id.slice(0, 8));
      expect(img.getAttribute("src")).toBe(ANH_GIU_CHO.src);
      unmount();
    }
  });

  it("[ANG-PH-05] mã KHÔNG nghi vẫn vẽ ảnh gốc (đối chứng)", () => {
    const { container } = render(<PubAnh id="ae64602080af6eeebb18341c8404c4e4" alt="a" sizes="300px" />);
    const img = container.querySelector("img")!;
    expect(img.hasAttribute("data-anh-giu-cho")).toBe(false);
    expect(thuocTinh(img)).toContain("ae646020");
  });
});

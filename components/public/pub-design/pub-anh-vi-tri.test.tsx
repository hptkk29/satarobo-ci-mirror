// @vitest-environment jsdom
// D2 — `<PubAnh vt>`: ảnh riêng của vị trí thắng ảnh theo mã; ảnh theo mã vẫn đổi MỌI vị trí chưa có ảnh riêng (hồi quy 83 ô cũ).
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { PubAnh } from "./pub-anh";
import { PubAnhGhiDeProvider } from "./pub-anh-ghi-de";

const ID = "ae64602080af6eeebb18341c8404c4e4"; // linh vật dùng ở /lien-he (mỗi cơ sở) và /ve-chung-toi
const URL_MA = "https://cdn.satarobo.vn/uploads/images/2026-12/anh-public-ae646020-chung.webp";
const URL_CS1 = "https://cdn.satarobo.vn/uploads/images/2026-12/anh-public-ae646020-cs1.webp";
const G_MA = { url: URL_MA, w: 900, h: 900 };
const G_CS1 = { url: URL_CS1, w: 900, h: 900 };

function ve(ghiDe: Record<string, typeof G_MA>, ghiDeViTri?: Record<string, typeof G_MA>) {
  const { container } = render(
    <PubAnhGhiDeProvider ghiDe={ghiDe} ghiDeViTri={ghiDeViTri}>
      <PubAnh id={ID} vt="lien-he/co-so/anh/cs1" alt="a" sizes="300px" />
      <PubAnh id={ID} vt="lien-he/co-so/anh/cs2" alt="b" sizes="300px" />
      <PubAnh id={ID} alt="c" sizes="300px" />
    </PubAnhGhiDeProvider>,
  );
  return [...container.querySelectorAll("img")].map((i) => ({ vt: i.getAttribute("data-vt"), src: decodeURIComponent(i.getAttribute("srcset") ?? i.getAttribute("src") ?? "") }));
}

describe("[PAV-02R] PubAnh theo vị trí", () => {
  afterEach(cleanup);

  it("[PAV-02R-a] ảnh riêng của cs1 chỉ đổi cs1; cs2 và chỗ gọi không `vt` giữ ảnh gốc", () => {
    const [cs1, cs2, khong] = ve({}, { "lien-he/co-so/anh/cs1": G_CS1 });
    expect(cs1.src).toContain(URL_CS1);
    expect(cs2.src).toContain(`/pub/${ID}`);
    expect(khong.src).toContain(`/pub/${ID}`);
  });

  it("[PAV-02R-b] HỒI QUY: chỉ có ảnh theo mã ⇒ MỌI vị trí của mã đó đổi (kể cả chỗ không `vt`)", () => {
    const ds = ve({ [ID]: G_MA });
    expect(ds.map((d) => d.src.includes(URL_MA))).toEqual([true, true, true]);
    // Provider kiểu cũ (không truyền ghiDeViTri) vẫn chạy.
    const { container } = render(
      <PubAnhGhiDeProvider ghiDe={{ [ID]: G_MA }}>
        <PubAnh id={ID} vt="lien-he/co-so/anh/cs1" alt="x" sizes="300px" />
      </PubAnhGhiDeProvider>,
    );
    expect(decodeURIComponent(container.querySelector("img")!.getAttribute("srcset") ?? "")).toContain(URL_MA);
  });

  it("[PAV-02R-c] cả hai ⇒ vị trí có ảnh riêng thắng, vị trí còn lại theo ảnh mã", () => {
    const [cs1, cs2, khong] = ve({ [ID]: G_MA }, { "lien-he/co-so/anh/cs1": G_CS1 });
    expect(cs1.src).toContain(URL_CS1);
    expect(cs2.src).toContain(URL_MA);
    expect(khong.src).toContain(URL_MA);
  });

  it("[PAV-02R-d] `data-vt` gắn trên <img> khi có `vt`, không gắn khi không có", () => {
    const ds = ve({});
    expect(ds.map((d) => d.vt)).toEqual(["lien-he/co-so/anh/cs1", "lien-he/co-so/anh/cs2", null]);
  });
});

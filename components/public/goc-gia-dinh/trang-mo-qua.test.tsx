// @vitest-environment jsdom
/**
 * [GGD-WOW-*] Màn mở quà: một món chính có hình xem trước của CHÍNH nó, các món còn lại là hàng bấm được, mỗi món nói rõ cách dùng,
 * Robot chỉ mang tên con khi kết quả trên máy cho phép, và lỗi hình xem trước có nút thử lại. Renderer thật (kéo config engine) được thay
 * bằng tờ giả có in mã món.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { BoQua, LoaiMonQua, MonQua } from "@/lib/goc-gia-dinh/hop-dong";
import { KHOA_KET_QUA_V2 } from "@/components/disc/may-v2";
import { ANH_ROBOT } from "@/components/public/disc/v2/robot";

const h = vi.hoisted(() => ({ hong: new Set<string>() }));

vi.mock("./qua/registry", () => {
  const to = (id: string) =>
    function To() {
      if (h.hong.has(id)) throw new Error("món hỏng");
      return (
        <div className="ggd-trang-in" data-testid={`to-${id}`}>
          <a href="/lien-ket-trong-mon">liên kết trong món</a>
          <img src={`/anh-${id}.webp`} alt="" />
        </div>
      );
    };
  const bo = (ids: string[]) => Object.fromEntries(ids.map((id) => [id, to(id)]));
  return { RENDERER_QUA: { disc: bo(["ho-so-robot", "cam-nang", "the", "tro-choi"]), "suc-khoe": bo(["bang", "lich"]), "tu-sach": {} } };
});

import { TrangMoQua } from "./trang-mo-qua";
import { KhungMonQua } from "./khung-mon-qua";
import { ManMoQua } from "./man-mo-qua";
import { monBatDau, xepMonBatDauTruoc } from "./mon-bat-dau";
import { boQuaDangBat } from "@/lib/goc-gia-dinh/qua/catalog";
import { docDaNhan, KHOA_DA_NHAN } from "@/lib/goc-gia-dinh/dau-da-nhan";
import { docHoSoTrenMay } from "./trang-mo-qua-may";

const mon = (id: string, loai: LoaiMonQua): MonQua => ({ id, ten: `Món ${id}`, moTa: `Mô tả ${id}`, loai, quyMo: `quy mô ${id}`, bat: true });
const DISC: BoQua = { nguon: "disc", ten: "Bộ DISC", moTa: "m", phienBan: "1", mon: [mon("cam-nang", "xem"), mon("ho-so-robot", "in"), mon("the", "anh"), mon("tro-choi", "choi")] };
const SK: BoQua = { nguon: "suc-khoe", ten: "Bộ SK", moTa: "m", phienBan: "1", mon: [mon("bang", "in"), mon("lich", "in")] };

const nhom = (ma: "D" | "I" | "S" | "C", nhanVat: string) => ({ ma, ten: ma, nhanVat, motDong: "x" });
const BON_NHOM = [nhom("D", "Rô Xung Phong"), nhom("I", "Rô Kể Chuyện"), nhom("S", "Rô Giữ Nhịp"), nhom("C", "Rô Tỉ Mỉ")];
/** Quyết định hiển thị máy chủ tính sẵn (rút gọn cho test) — kho máy bỏ qua bản thiếu chúng. */
const HT = { tieuDe: "t", baY: [], cauHoi: [] };
const coHT = (x: unknown) => (x && typeof x === "object" && (x as { ok?: unknown }).ok === true && "neuTen" in x ? { ...HT, ...x } : x);
const ketQua = (hocSinh: unknown, phuHuynh: unknown = { ok: true, loai: "don", noiBat: [nhom("I", "Robot của ba mẹ")], neuTen: [nhom("I", "Robot của ba mẹ")] }) =>
  JSON.stringify({ v: 2, ketQua: { nhom: BON_NHOM, phuHuynh: coHT(phuHuynh), hocSinh: coHT(hocSinh) } });
// `neuTen` = đúng giá trị `docTheoDiem` cho từng dạng (máy chủ tính).
const DON = { ok: true, loai: "don", noiBat: [nhom("S", "Rô Giữ Nhịp")], neuTen: [nhom("S", "Rô Giữ Nhịp")] };
const PHA = { ok: true, loai: "pha", noiBat: [nhom("D", "Rô Xung Phong"), nhom("S", "Rô Giữ Nhịp")], neuTen: [nhom("D", "Rô Xung Phong"), nhom("S", "Rô Giữ Nhịp")] };
const DEU = { ok: true, loai: "deu", noiBat: [], neuTen: [] };
const DUOI_GIUA = { ok: true, loai: "don", noiBat: [nhom("D", "Rô Xung Phong")], neuTen: [] };
const PHANG = { ok: false, thongBao: "chưa đủ" };

let kho: Map<string, string>;
beforeEach(() => {
  kho = new Map();
  Object.defineProperty(window, "sessionStorage", {
    configurable: true,
    value: { getItem: (k: string) => kho.get(k) ?? null, setItem: (k: string, v: string) => void kho.set(k, v), removeItem: (k: string) => void kho.delete(k) },
  });
  h.hong.clear();
});
afterEach(cleanup);

const dung = async (bo: BoQua, them: Partial<Parameters<typeof TrangMoQua>[0]> = {}) => {
  const r = render(<TrangMoQua boQua={bo} {...them} />);
  await act(async () => {});
  return r;
};
const dungMan = async (bo: BoQua) => {
  const r = render(<ManMoQua boQua={bo} />);
  await act(async () => {});
  return r;
};
const anhDau = (goc: HTMLElement) => Array.from(goc.querySelectorAll(".ggd-mo-dau img")).map((i) => i.getAttribute("src") ?? "");

describe("[GGD-N05] người giữ thẻ mở trang quà ⇒ máy nhớ để menu bày lối quay lại", () => {
  let may: Map<string, string>;
  beforeEach(() => {
    may = new Map();
    Object.defineProperty(window, "localStorage", {
      configurable: true,
      value: { getItem: (k: string) => may.get(k) ?? null, setItem: (k: string, v: string) => void may.set(k, v), removeItem: (k: string) => void may.delete(k) },
    });
  });

  it("trang danh sách quà: ghi đúng mã bộ, không gì khác", async () => {
    expect(docDaNhan()).toEqual([]);
    await dung(SK);
    expect(docDaNhan()).toEqual(["suc-khoe"]);
    expect([...may.keys()]).toEqual([KHOA_DA_NHAN]);
  });

  it("trang một món: cộng thêm vào mã đã nhớ", async () => {
    await dung(SK);
    render(
      <KhungMonQua nguon="disc" mon={mon("cam-nang", "xem")}>
        nội dung
      </KhungMonQua>,
    );
    await act(async () => {});
    expect(docDaNhan()).toEqual(["suc-khoe", "disc"]);
  });

  it("bộ không còn món nào mở ⇒ không ghi gợi ý", async () => {
    await dung({ ...SK, mon: [] });
    expect(docDaNhan()).toEqual([]);
  });
});

describe("[GGD-WOW-01] bố cục: khối báo quà + bộ sưu tập (Figma «Gift reveal» · «Gift collection»)", () => {
  const theCuaBo = (goc: HTMLElement) => Array.from(goc.querySelectorAll<HTMLElement>(".ggd-mo-hang"));
  // Món «Bắt đầu từ đây» là h2, các món còn lại h3: đúng MỘT tiêu đề trong mỗi thẻ.
  const tenThe = (li: HTMLElement) => within(li).getByRole("heading").textContent;

  // Nút cam duy nhất chuyển sang MÀN MỞ QUÀ riêng ([GGD-WOW-05]); bộ quà không còn nút cam nào.
  it("DISC: hồ sơ đứng ĐẦU bộ dù danh mục xếp sau; bộ quà không có nút cam", async () => {
    const { container } = await dung(DISC);
    expect(tenThe(screen.getByTestId("ggd-mon-chinh"))).toBe("Món ho-so-robot");
    expect(container.querySelectorAll(".g2-nut--cta, .btn-acc")).toHaveLength(0);
    expect(container.querySelector("#bo-qua .ggd-mo-ds")).not.toBeNull();
  });

  it("bộ khác: món đầu bộ là món ĐẦU còn lại sau cấu hình quản trị", async () => {
    await dung({ ...SK, mon: [mon("lich", "in"), mon("bang", "in")] });
    expect(tenThe(screen.getByTestId("ggd-mon-chinh"))).toBe("Món lich");
  });

  it("tiêu đề đúng, không còn dòng nhãn viết hoa kiểu máy", async () => {
    const man = await dungMan(DISC);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Món quà của con đã sẵn sàng!");
    expect(man.container.querySelector(".mono, .grad, .card")).toBeNull();
    cleanup();
    const { container } = await dung(DISC);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Bộ DISC");
    expect(document.body.textContent).not.toContain("đã sẵn sàng");
    expect(container.querySelector(".mono")).toBeNull();
    expect(container.querySelector(".grad")).toBeNull();
    expect(container.querySelector(".card")).toBeNull();
  });

  it("mỗi món là MỘT thẻ có đúng MỘT lối vào cho bàn phím, đúng đường dẫn, có bìa, nói rõ cách dùng + quy mô", async () => {
    const { container } = await dung(DISC);
    const thay = theCuaBo(container).map((li) => {
      // Đếm MỌI thẻ <a>/<area> trong thẻ quà, kể cả thứ ẩn với trình đọc màn hình. Ngoại lệ, đúng BA loại:
      //  (a) `a.g2-mon-phu` — lớp bấm trên bìa: cùng đích với nút, tabindex -1 + aria-hidden; phải có ĐÚNG MỘT (kiểm ngay dưới);
      //  (b) liên kết thuộc chính nội dung món, nằm trong khung xem trước `inert` + `aria-hidden` ở bìa: chỉ để nhìn ([GGD-WOW-02]);
      //  (c) CHỈ ở thẻ hồ sơ DISC: lời dặn khi tab không có kết quả của con mời quay lại làm bài, đúng đích `/disc/bat-dau`.
      const hoSo = tenThe(li) === "Món ho-so-robot";
      const lk = Array.from(li.querySelectorAll("a, area")).filter(
        (a) =>
          !a.matches("a.g2-mon-phu") &&
          !a.closest('.g2-mon-bia .ggd-mo-xem-trong[inert][aria-hidden="true"]') &&
          !(hoSo && a.matches('[data-testid="ggd-ho-so-chung"] a[href="/disc/bat-dau"]')),
      );
      expect(lk.map((a) => a.getAttribute("href"))).toHaveLength(1);
      expect(li.querySelectorAll("a.g2-mon-phu")).toHaveLength(1);
      expect(li.querySelector(".g2-mon-bia .ggd-mo-xem, .g2-mon-bia .g2-bia")).not.toBeNull();
      // Bấm vào bìa cũng mở cùng chỗ, nhưng không lặp lối vào cho bàn phím / trình đọc màn hình.
      const phu = li.querySelector("a.g2-mon-phu")!;
      expect([phu.getAttribute("href"), phu.getAttribute("tabindex"), phu.getAttribute("aria-hidden")]).toEqual([lk[0]!.getAttribute("href"), "-1", "true"]);
      return [lk[0]!.getAttribute("href"), lk[0]!.getAttribute("aria-label"), li.querySelector(".g2-mon-dang")!.textContent];
    });
    expect(thay).toEqual([
      ["/goc-gia-dinh/qua/disc/ho-so-robot", "Mở ngay: Món ho-so-robot", "Xem trên web · quy mô ho-so-robot"],
      ["/goc-gia-dinh/qua/disc/cam-nang", "Mở ngay: Món cam-nang", "Đọc trên web · quy mô cam-nang"],
      ["/goc-gia-dinh/qua/disc/the", "Mở ngay: Món the", "Xem trên web · quy mô the"],
      ["/goc-gia-dinh/qua/disc/tro-choi", "Chơi ngay: Món tro-choi", "Chơi trên web · quy mô tro-choi"],
    ]);
  });

  it("không bày «Tải xuống» / tiến trình tải: không món nào có tệp tải thẳng", async () => {
    await dung(DISC);
    expect(document.body.textContent).not.toMatch(/Tải xuống|Đang tải|Đã tải/);
  });

  it("CSS: bìa phủ lối bấm, nút «Thử lại» của hình xem trước được nhường cú bấm, lối về đủ 44px", () => {
    const css = readFileSync(resolve(process.cwd(), "app/(public)/pub-design/goc-gia-dinh-mo-qua.css"), "utf8");
    const khoi = readFileSync(resolve(process.cwd(), "app/(public)/pub-design/ggd2-khoi.css"), "utf8");
    expect(khoi).toContain(".g2-mon-phu{position:absolute;inset:0;z-index:2}");
    expect(khoi).toContain(".g2-mon-bia:has(.ggd-mo-xem-loi) + .g2-mon-phu{display:none}");
    expect(css).toMatch(/\.ggd-mon-ve\{[^}]*min-height:44px/);
    // Bàn phím vẫn thấy viền ở mọi lối vào, và nút «Mở ngay» đủ cao cho ngón tay.
    const token = readFileSync(resolve(process.cwd(), "app/(public)/pub-design/ggd2-token.css"), "utf8");
    expect(token).toMatch(/\.ggd2 :is\(a,button,[^)]*\):focus-visible\{outline:2px solid/);
    expect(token).toMatch(/\.ggd2 \.g2-nut\{[^}]*min-height:48px/);
  });

  // Thay ba khẳng định CSS của «hàng» cũ. «Liên kết phủ cả hàng» → lớp bấm phủ trọn bìa + nút «Mở ngay»; «viền khi dùng bàn phím» và
  // «đủ cao cho ngón tay» gắn vào phần tử thật. KHÔNG còn áp dụng: «hàng cao ≥ 108px» (không còn bố cục hàng; mỗi món là thẻ có bìa).
  it("[a11y] mỗi lối vào: viền bàn phím áp tới và không bị tắt, nút cao ≥ 44px, lớp bấm phủ trọn bìa", async () => {
    const { container } = await dung(DISC);
    container.classList.add("page");
    const doc = (t: string) => readFileSync(resolve(process.cwd(), `app/(public)/pub-design/${t}.css`), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    const css = ["ggd2-token", "ggd2-khoi", "goc-gia-dinh-mo-qua"].map(doc).join("\n");
    // Mọi luật (kể cả trong @media), mỗi bộ chọn một dòng.
    const luat = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ chon: m[1]!.trim(), than: m[2]! }));
    const ap = (el: Element, chon: string) => {
      try {
        return el.matches(chon);
      } catch {
        return false;
      }
    };
    const vien = /^(.+):focus-visible$/;
    const coVien = (el: Element) => luat.some((l) => vien.test(l.chon) && /outline:2px solid/.test(l.than) && ap(el, l.chon.replace(vien, "$1")));
    const tatVien = (el: Element) => luat.filter((l) => /(^|;)outline:(none|0)\b/.test(l.than)).filter((l) => ap(el, l.chon.replace(/:focus(-visible)?/g, "")));
    const caoToiThieu = (el: Element) => luat.filter((l) => ap(el, l.chon)).flatMap((l) => [...l.than.matchAll(/(?:^|;)min-height:(\d+)px/g)].map((m) => Number(m[1])));
    const the = Array.from(container.querySelectorAll<HTMLElement>(".ggd-mo-hang"));
    expect(the).toHaveLength(4);
    const man = await dungMan(DISC);
    man.container.classList.add("page");
    const nutMan = Array.from(man.container.querySelectorAll(".ggd-man-nut a"));
    expect(nutMan).toHaveLength(2);
    const loiVao = [...nutMan, ...the.map((li) => within(li).getByRole("link", { name: /^(Mở|Chơi) ngay: / }))];
    for (const a of loiVao) {
      const ten = a.getAttribute("aria-label") ?? a.textContent;
      expect(coVien(a), `viền: ${ten}`).toBe(true);
      expect(tatVien(a), `bị tắt viền: ${ten}`).toEqual([]);
      const cao = caoToiThieu(a);
      expect(cao.length, `không luật chiều cao: ${ten}`).toBeGreaterThan(0);
      expect(Math.min(...cao), `cao: ${ten}`).toBeGreaterThanOrEqual(44);
    }
    for (const li of the) {
      const phu = li.querySelector("a.g2-mon-phu")!;
      const san = phu.parentElement!;
      expect([san.matches(".g2-mon-san"), san.querySelector(":scope > .g2-mon-bia") !== null]).toEqual([true, true]);
      expect(luat.some((l) => ap(phu, l.chon) && l.than.includes("position:absolute;inset:0"))).toBe(true);
      expect(luat.some((l) => ap(san, l.chon) && /(^|;)position:relative/.test(l.than))).toBe(true);
    }
  });

  it("một món duy nhất ⇒ bộ sưu tập đúng một thẻ, không có mục «còn lại»", async () => {
    const { container } = await dung({ ...SK, mon: [mon("bang", "in")] });
    expect(theCuaBo(container)).toHaveLength(1);
    expect(screen.getByText("1 món. Mở dùng được ngay.")).toBeTruthy();
    expect(screen.queryByRole("heading", { name: /món còn lại/ })).toBeNull();
  });

  it("không món nào ⇒ có lời giải thích, không báo «đã sẵn sàng»", async () => {
    await dung({ ...SK, mon: [] });
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Chưa có món nào để mở");
    expect(document.body.textContent).toContain("Bộ «Bộ SK» hiện chưa có món nào đang mở");
  });

  it("không phiếu SĐT, không đòi tư vấn; ô nhập duy nhất là email tài liệu (HF5); không có link ký thì nói đổi máy phải nhận lại", async () => {
    const { container } = await dung(SK);
    expect(container.querySelector("input[type=tel]")).toBeNull();
    for (const o of container.querySelectorAll("form, input")) expect(o.closest("[data-testid=trang-qua-email-tai-lieu]")).not.toBeNull();
    expect(document.body.textContent).not.toMatch(/tư vấn|học thử|Số điện thoại/);
    expect(document.body.textContent).toContain("tối đa 180 ngày");
    expect(document.body.textContent).toContain("thì cần nhận lại.");
    cleanup();
    // QA L7-07: máy mở bằng link còn 89 ngày thì không được đọc «180».
    await dung(SK, { hanMayNgay: 89 });
    expect(document.body.textContent).toContain("Máy này giữ quyền mở quà tối đa 89 ngày.");
    expect(document.body.textContent).not.toContain("180 ngày");
    expect(screen.queryByRole("button", { name: "Sao chép link mở lại quà" })).toBeNull();
  });

  it("có link ký (OD-07) ⇒ nút sao chép nằm trong «Lưu và mở lại», chữ không còn bảo phải nhận lại", async () => {
    await dung(SK, { duongDanMoLai: "/goc-gia-dinh/qua/mo?t=abc" });
    const nut = screen.getByRole("button", { name: "Sao chép link mở lại quà" });
    expect(nut.closest(".ggd-mo-luu")).not.toBeNull();
    expect(document.body.textContent).toContain("mở lại bằng link sao chép ở dưới.");
    expect(document.body.textContent).not.toContain("thì cần nhận lại.");
  });
});

describe("[GGD-SK-EMAIL] HF5 §2: trang quà Sức khỏe có luồng nhận tài liệu qua email", () => {
  it("Sức khỏe: khối email dùng chung, không ô SĐT; DISC không có khối này", async () => {
    const { container } = await dung(SK);
    const khoi = screen.getByTestId("trang-qua-email-tai-lieu");
    expect(within(khoi).getByText("Gửi cẩm nang qua email")).toBeTruthy();
    expect(khoi.querySelector("input[type=email]")).not.toBeNull();
    expect(container.querySelector("input[type=tel]")).toBeNull();
    // ngay dưới tên bộ, TRƯỚC danh sách món (không bắt cuộn hết bộ quà mới thấy).
    const dau = container.querySelector(".ggd-bo-dau")!;
    const ds = container.querySelector("#bo-qua")!;
    expect(dau.compareDocumentPosition(khoi) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(khoi.compareDocumentPosition(ds) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    cleanup();
    await dung(DISC);
    expect(screen.queryByTestId("trang-qua-email-tai-lieu")).toBeNull();
  });
  it("Sức khỏe đang có mốc ẩn lời mời (cảnh báo 24 giờ) ⇒ không vẽ khối email", async () => {
    window.localStorage.setItem("sata.an-loi-moi.v1", String(Date.now() + 3_600_000));
    try {
      await dung(SK);
      expect(screen.getByTestId("trang-qua-email-tai-lieu").querySelector("input")).toBeNull();
    } finally {
      window.localStorage.removeItem("sata.an-loi-moi.v1");
    }
  });
});

describe("[GGD-SK-EMAIL-02] HF5 §2: màn ?man=mo-qua ngay sau khi gửi phiếu có email tài liệu Sức khỏe", () => {
  it("Sức khỏe: khối email ngay sau hai nút mở quà; không ô SĐT; DISC không có", async () => {
    const { container } = await dungMan(SK);
    const khoi = screen.getByTestId("man-qua-email-tai-lieu");
    expect(within(khoi).getByText("Gửi cẩm nang qua email")).toBeTruthy();
    expect(khoi.querySelector("input[type=email]")).not.toBeNull();
    expect(container.querySelector("input[type=tel]")).toBeNull();
    const nut = container.querySelector(".ggd-man-nut")!;
    expect(nut.compareDocumentPosition(khoi) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    cleanup();
    await dungMan(DISC);
    expect(screen.queryByTestId("man-qua-email-tai-lieu")).toBeNull();
  });
  it("mốc ẩn lời mời (cảnh báo 24 giờ) ⇒ không ô nhập email", async () => {
    window.localStorage.setItem("sata.an-loi-moi.v1", String(Date.now() + 3_600_000));
    try {
      await dungMan(SK);
      expect(screen.getByTestId("man-qua-email-tai-lieu").querySelector("input")).toBeNull();
    } finally {
      window.localStorage.removeItem("sata.an-loi-moi.v1");
    }
  });
});

describe("[GGD-WOW-06] trang bộ quà (Figma 227:224255)", () => {
  it("đường dẫn, tên bộ làm tiêu đề, món «Bắt đầu từ đây» đứng riêng, số món còn lại đúng", async () => {
    const { container } = await dung(DISC);
    expect(Array.from(container.querySelectorAll(".ggd-duong li")).map((li) => [li.textContent, li.querySelector("a")?.getAttribute("href") ?? null])).toEqual([
      ["Góc gia đình", "/goc-gia-dinh"],
      ["DISC", "/disc"],
      ["Bộ quà của con", null],
    ]);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Bộ DISC");
    expect(within(screen.getByTestId("ggd-mon-chinh")).getByText("Bắt đầu từ đây")).toBeTruthy();
    expect(container.querySelectorAll(".g2-mon-nhan-tren")).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 2, name: "3 món còn lại" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Mở quà đã nhận" }).getAttribute("href")).toBe("/goc-gia-dinh/qua");
  });

  it("bộ thật «Con lớn lên mỗi ngày» bắt đầu bằng Lịch 30 ngày; quản trị tắt món đó ⇒ món đầu còn lại, không trỏ vào món đã gỡ", () => {
    const that = boQuaDangBat("suc-khoe")!;
    expect(monBatDau(that)!.id).toBe("lich-30-ngay");
    const daTat = { ...that, mon: that.mon.filter((m) => m.id !== "lich-30-ngay") };
    expect(monBatDau(daTat)!.id).toBe(daTat.mon[0]!.id);
    expect(xepMonBatDauTruoc(that).map((m) => m.id)).toEqual(["lich-30-ngay", ...that.mon.map((m) => m.id).filter((id) => id !== "lich-30-ngay")]);
    expect(monBatDau(boQuaDangBat("disc")!)!.id).toBe("ho-so-robot");
  });

  it("[HF4-B1] không còn khối «In ở nhà cho đẹp» / lời dặn «Lưu thành PDF» trên trang bộ quà (Owner 02/12)", async () => {
    const { container } = await dung(SK);
    expect(screen.queryByRole("heading", { name: /In ở nhà cho đẹp/ })).toBeNull();
    expect(container.textContent).not.toMatch(/Lưu thành PDF|In hoặc lưu|hộp in/);
  });

  it("không bịa dữ liệu bản vẽ: không tên nhà, ngày nhận, tải tệp, Zalo, lời mời mục khác", async () => {
    await dung(SK);
    expect(document.body.textContent).not.toMatch(/Dành cho nhà|nhận ngày|Tải PDF|Tải xuống|Đã tải|Zalo|Khi cả nhà đã dùng quà|Khám phá Góc gia đình/);
  });

  it("điện thoại: bìa các món còn lại được thu thấp (trang không dài vì hình xem trước)", () => {
    const css = readFileSync(resolve(process.cwd(), "app/(public)/pub-design/goc-gia-dinh-mo-qua.css"), "utf8").replace(/\r/g, "");
    const khoi = /@media \(max-width:639\.98px\)\{\n([\s\S]*?)\n\}/.exec(css)![1]!;
    expect(khoi).toContain(".ggd-mo-ds:not(.ggd-mo-ds--chinh) .g2-mon-san{aspect-ratio:16/10}");
  });
});

describe("[GGD-WOW-05] màn mở quà riêng (Figma 227:223846)", () => {
  it("một nút cam mở món bắt đầu + một lối «Xem cả bộ quà»; hình nhỏ đủ món theo danh mục, không dựng nội dung quà", async () => {
    const { container } = await dungMan(DISC);
    const lk = Array.from(container.querySelectorAll(".ggd-man-nut a")).map((a) => [a.textContent!.trim(), a.getAttribute("href"), a.classList.contains("g2-nut--cta")]);
    expect(lk).toEqual([
      ["Mở «Món ho-so-robot»", "/goc-gia-dinh/qua/disc/ho-so-robot", true],
      ["Xem cả bộ quà", "/goc-gia-dinh/qua/disc", false],
    ]);
    expect(container.querySelectorAll(".g2-nut--cta")).toHaveLength(1);
    expect(Array.from(container.querySelectorAll(".ggd-man-ds li > span:last-child")).map((x) => x.textContent)).toEqual(DISC.mon.map((m) => m.ten));
    expect(container.querySelector(".ggd-trang-in, .ggd-mo-xem")).toBeNull();
    // Chỉ mã `cam-nang` có ảnh xem trước dựng sẵn; ba món còn lại dùng bìa chữ.
    expect(Array.from(container.querySelectorAll(".ggd-man-ds img")).map((i) => i.getAttribute("src")).filter((s) => s?.startsWith("/ggd-xem-truoc/"))).toEqual(["/ggd-xem-truoc/disc-cam-nang.webp"]);
    expect(container.querySelectorAll(".ggd-man-ds .g2-bia")).toHaveLength(3);
  });

  it("không phiếu, không chờ giả, không Zalo, không hứa thời gian; vẫn nhớ bộ đã nhận và mang lớp ẩn nút mời học của khu quà", async () => {
    const may = new Map<string, string>();
    Object.defineProperty(window, "localStorage", {
      configurable: true,
      value: { getItem: (k: string) => may.get(k) ?? null, setItem: (k: string, v: string) => void may.set(k, v), removeItem: (k: string) => void may.delete(k) },
    });
    const { container } = await dungMan(SK);
    expect(container.querySelector("[role=progressbar]")).toBeNull();
    // HF5: ô nhập / nút DUY NHẤT là khối email tài liệu dùng chung (không phiếu SĐT, không nút giả).
    for (const o of container.querySelectorAll("form, input, button")) expect(o.closest("[data-testid=man-qua-email-tai-lieu]")).not.toBeNull();
    expect(container.querySelector("input[type=tel]")).toBeNull();
    expect(container.textContent).not.toMatch(/Zalo|phút|giây|tư vấn|học thử|Số điện thoại|Đang mở|Đang tải/);
    expect(docDaNhan()).toEqual(["suc-khoe"]);
    expect(container.querySelector("section.ggd-qua.ggd-mo")).not.toBeNull();
    const ma = readFileSync(resolve(process.cwd(), "components/public/goc-gia-dinh/man-mo-qua.tsx"), "utf8");
    expect(ma).not.toMatch(/setTimeout|setInterval|location\.|redirect\(/);
  });

  it("DISC: lời dặn nhận hồ sơ qua email đứng ngay trên màn có nút mở; bộ khác không có", async () => {
    kho.set(KHOA_KET_QUA_V2, ketQua(DON));
    await dungMan(DISC);
    expect(screen.getByTestId("ggd-ho-so-con").textContent).toContain("Toàn bộ kết quả của con nằm ở màn kết quả DISC");
    cleanup();
    await dungMan(SK);
    expect(screen.queryByTestId("ggd-ho-so-con")).toBeNull();
    expect(screen.queryByTestId("ggd-ho-so-chung")).toBeNull();
  });
});

describe("[GGD-WOW-02] hình xem trước là chính món quà, chỉ để nhìn", () => {
  it("dựng renderer của đúng món trong khung inert + aria-hidden ⇒ liên kết bên trong không thành lối đi", async () => {
    await dung(SK);
    const to = screen.getByTestId("to-bang");
    const bao = to.closest(".ggd-mo-xem-trong")!;
    expect(bao.hasAttribute("inert")).toBe(true);
    expect(bao.getAttribute("aria-hidden")).toBe("true");
    expect(screen.queryByRole("link", { name: "liên kết trong món" })).toBeNull();
    expect(screen.getByTestId("to-lich").closest(".ggd-mo-hang")).not.toBeNull();
  });

  it("trò chơi không bị dựng chạy ngầm — dùng sticker", async () => {
    await dung(DISC);
    expect(screen.queryByTestId("to-tro-choi")).toBeNull();
  });

  it("ảnh trong hình xem trước tải lỗi ⇒ «Thử lại», bấm thì dựng lại", async () => {
    await dung({ ...SK, mon: [mon("bang", "in")] });
    const anhCu = screen.getByTestId("to-bang").querySelector("img")!;
    expect(screen.queryByRole("button", { name: "Thử lại" })).toBeNull();
    fireEvent.error(anhCu);
    fireEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(screen.queryByRole("button", { name: "Thử lại" })).toBeNull();
    expect(screen.getByTestId("to-bang").querySelector("img")).not.toBe(anhCu);
  });

  it("ảnh đã hỏng TRƯỚC khi trang chạy mã (ảnh dựng từ máy chủ) vẫn hiện «Thử lại»", async () => {
    const xong = vi.spyOn(HTMLImageElement.prototype, "complete", "get").mockReturnValue(true);
    const rong = vi.spyOn(HTMLImageElement.prototype, "naturalWidth", "get").mockReturnValue(0);
    await dung({ ...SK, mon: [mon("bang", "in")] });
    expect(screen.getByRole("button", { name: "Thử lại" })).toBeTruthy();
    xong.mockRestore();
    rong.mockRestore();
  });

  it("một món dựng lỗi ⇒ các món khác vẫn hiện, món lỗi thử lại được", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    h.hong.add("lich");
    await dung(SK);
    expect(screen.getByTestId("to-bang")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Mở ngay: Món lich" })).toBeTruthy();
    h.hong.clear();
    fireEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(screen.getByTestId("to-lich")).toBeTruthy();
    log.mockRestore();
  });
});

describe("[GGD-WOW-03] không cá nhân hoá giả", () => {
  it.each([
    ["máy không có kết quả", null],
    ["kết quả hỏng", "{không phải json"],
    ["bài của con chưa đủ kết luận (bài ba/mẹ thì có Robot)", ketQua(PHANG)],
    ["bốn xu hướng cân bằng", ketQua(DEU)],
    ["chưa xu hướng nào tới giữa thang (QA L7-03)", ketQua(DUOI_GIUA)],
    ["kho máy thiếu điểm", ketQua({ ok: true, loai: "don", noiBat: [nhom("S", "Rô Giữ Nhịp")] })],
  ])("%s ⇒ Robot CHUNG, không tên Robot nào", async (_ten, tho) => {
    if (tho) kho.set(KHOA_KET_QUA_V2, tho);
    const { container } = await dungMan(DISC);
    expect(anhDau(container)).toEqual(["/portal/sticker/qua.webp"]);
    expect(screen.queryByTestId("ggd-robot-cua-con")).toBeNull();
    expect(container.querySelector(".ggd-mo-dau")!.textContent).not.toMatch(/Rô |Robot của ba mẹ/);
  });

  it.each([
    ["một Robot", DON, ["Rô Giữ Nhịp"], [ANH_ROBOT.S]],
    ["hai Robot (pha)", PHA, ["Rô Xung Phong + Rô Giữ Nhịp"], [ANH_ROBOT.D, ANH_ROBOT.S]],
    ["ba xu hướng đồng đỉnh: đủ ba Robot, không chọn hai", { ...PHA, noiBat: [BON_NHOM[0], BON_NHOM[1]], neuTen: [BON_NHOM[0], BON_NHOM[1], BON_NHOM[2]] }, ["Rô Xung Phong + Rô Kể Chuyện + Rô Giữ Nhịp"], [ANH_ROBOT.D, ANH_ROBOT.I, ANH_ROBOT.S]],
  ])("%s: đúng Robot của CON, đọc từ máy", async (_ten, con, chu, anh) => {
    kho.set(KHOA_KET_QUA_V2, ketQua(con));
    const { container } = await dungMan(DISC);
    expect(screen.getByTestId("ggd-robot-cua-con").querySelector("b")!.textContent).toBe(chu[0]);
    const src = anhDau(container).map(decodeURIComponent);
    expect(src).toHaveLength(anh.length);
    anh.forEach((ma, i) => expect(src[i]).toContain(ma));
    expect(document.body.textContent).not.toContain("Robot của ba mẹ");
  });

  it("bộ KHÁC DISC không bao giờ đọc Robot của con dù máy đang có kết quả", async () => {
    kho.set(KHOA_KET_QUA_V2, ketQua(DON));
    const { container } = await dungMan(SK);
    expect(anhDau(container)).toEqual(["/portal/sticker/qua.webp"]);
    expect(document.body.textContent).not.toContain("Rô Giữ Nhịp");
  });

  it("[HF4] kho máy giữ TÓM TẮT (không điểm): Robot đọc từ `neuTen` máy chủ đã tính; `neuTen` rỗng ⇒ không tên Robot", () => {
    kho.set(KHOA_KET_QUA_V2, ketQua({ ok: true, loai: "pha", noiBat: [nhom("D", "Rô Xung Phong"), nhom("S", "Rô Giữ Nhịp")], neuTen: [nhom("D", "Rô Xung Phong")] }));
    expect(docHoSoTrenMay(window.sessionStorage)).toEqual({ coHoSo: true, robot: [{ ma: "D", nhanVat: "Rô Xung Phong" }] });
    kho.set(KHOA_KET_QUA_V2, ketQua({ ok: true, loai: "don", noiBat: [nhom("S", "Rô Giữ Nhịp")], neuTen: [] }));
    expect(docHoSoTrenMay(window.sessionStorage)).toEqual({ coHoSo: true, robot: [] });
  });

  it("mã nhóm lạ trong kho máy bị bỏ, không dựng ảnh bừa", () => {
    kho.set(KHOA_KET_QUA_V2, ketQua({ ok: true, loai: "don", noiBat: [{ ma: "Z", nhanVat: "Robot lạ" }], neuTen: [{ ma: "Z", nhanVat: "Robot lạ" }] }));
    expect(docHoSoTrenMay(window.sessionStorage)).toEqual({ coHoSo: true, robot: [] });
  });
});

describe("[GGD-WOW-04] hồ sơ DISC: nói thật về chỗ lưu", () => {
  it("còn kết quả ⇒ nói toàn bộ kết quả nằm ở màn kết quả DISC, gửi về email từ đó (Owner 29/12), KHÔNG còn «chỉ trong tab»/in/PDF; hình xem trước là hồ sơ của con", async () => {
    kho.set(KHOA_KET_QUA_V2, ketQua(DON));
    await dung(DISC);
    const ghiChu = screen.getByTestId("ggd-ho-so-con").textContent ?? "";
    expect(ghiChu).toContain("Toàn bộ kết quả của con nằm ở màn kết quả DISC");
    expect(ghiChu).toContain("từ đó ba mẹ gửi được hồ sơ về email");
    expect(ghiChu).not.toMatch(/trong tab|đóng tab|lưu PDF|\bin\b/);
    expect(within(screen.getByTestId("ggd-mon-chinh")).getByTestId("to-ho-so-robot")).toBeTruthy();
    expect(screen.queryByTestId("ggd-bia-ho-so")).toBeNull();
  });

  it("mất kết quả (đóng tab rồi mở lại) ⇒ nói là bản chung, có lối làm lại, KHÔNG dựng hồ sơ cho ai", async () => {
    await dung(DISC);
    expect(screen.getByTestId("ggd-ho-so-chung").textContent).toContain("bản giới thiệu chung");
    expect(screen.getByRole("link", { name: "Làm bài để có hồ sơ của con" }).getAttribute("href")).toBe("/disc/bat-dau");
    expect(screen.getByTestId("ggd-bia-ho-so")).toBeTruthy();
    expect(screen.queryByTestId("to-ho-so-robot")).toBeNull();
  });

  it("bộ khác không có lời dặn hồ sơ", async () => {
    await dung(SK);
    expect(screen.queryByTestId("ggd-ho-so-chung")).toBeNull();
    expect(screen.queryByTestId("ggd-ho-so-con")).toBeNull();
    expect(screen.getByTestId("ggd-mon-chinh").textContent).toContain("Mô tả bang");
  });
});

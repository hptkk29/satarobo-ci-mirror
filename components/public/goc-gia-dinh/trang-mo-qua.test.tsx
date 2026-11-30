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
import { docDaNhan, KHOA_DA_NHAN } from "@/lib/goc-gia-dinh/dau-da-nhan";
import { docHoSoTrenMay } from "./trang-mo-qua-may";

const mon = (id: string, loai: LoaiMonQua): MonQua => ({ id, ten: `Món ${id}`, moTa: `Mô tả ${id}`, loai, quyMo: `quy mô ${id}`, bat: true });
const DISC: BoQua = { nguon: "disc", ten: "Bộ DISC", moTa: "m", phienBan: "1", mon: [mon("cam-nang", "xem"), mon("ho-so-robot", "in"), mon("the", "anh"), mon("tro-choi", "choi")] };
const SK: BoQua = { nguon: "suc-khoe", ten: "Bộ SK", moTa: "m", phienBan: "1", mon: [mon("bang", "in"), mon("lich", "in")] };

const nhom = (ma: "D" | "I" | "S" | "C", nhanVat: string) => ({ ma, ten: ma, nhanVat, motDong: "x" });
const BON_NHOM = [nhom("D", "Rô Xung Phong"), nhom("I", "Rô Kể Chuyện"), nhom("S", "Rô Giữ Nhịp"), nhom("C", "Rô Tỉ Mỉ")];
const diem = (D: number, I: number, S: number, C: number) => ({ D, I, S, C });
const ketQua = (hocSinh: unknown, phuHuynh: unknown = { ok: true, loai: "don", noiBat: [nhom("I", "Robot của ba mẹ")] }) =>
  JSON.stringify({ v: 1, ketQua: { nhom: BON_NHOM, phuHuynh, hocSinh, ghepDoi: null } });
const DON = { ok: true, loai: "don", noiBat: [nhom("S", "Rô Giữ Nhịp")], diem: diem(25, 25, 75, 0) };
const PHA = { ok: true, loai: "pha", noiBat: [nhom("D", "Rô Xung Phong"), nhom("S", "Rô Giữ Nhịp")], diem: diem(80, 20, 75, 0) };
const DEU = { ok: true, loai: "deu", noiBat: [], diem: diem(75, 75, 75, 75) };
const DUOI_GIUA = { ok: true, loai: "don", noiBat: [nhom("D", "Rô Xung Phong")], diem: diem(40, 30, 20, 10) };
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

describe("[GGD-WOW-01] bố cục: một món chính + hàng gọn", () => {
  it("DISC: hồ sơ đứng làm món chính dù danh mục xếp sau; chỉ MỘT nút cam", async () => {
    const { container } = await dung(DISC);
    const chinh = screen.getByTestId("ggd-mon-chinh");
    expect(within(chinh).getByRole("heading", { level: 2 }).textContent).toBe("Món ho-so-robot");
    expect(container.querySelectorAll(".btn-acc")).toHaveLength(1);
    expect(chinh.querySelector(".btn-acc")!.getAttribute("href")).toBe("/goc-gia-dinh/qua/disc/ho-so-robot");
  });

  it("bộ khác: món chính là món ĐẦU còn lại sau cấu hình quản trị", async () => {
    await dung({ ...SK, mon: [mon("lich", "in"), mon("bang", "in")] });
    expect(within(screen.getByTestId("ggd-mon-chinh")).getByRole("heading", { level: 2 }).textContent).toBe("Món lich");
  });

  it("tiêu đề đúng, không còn dòng nhãn viết hoa kiểu máy", async () => {
    const { container } = await dung(DISC);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Món quà của con đã sẵn sàng!");
    expect(container.querySelector(".mono")).toBeNull();
    expect(container.querySelector(".grad")).toBeNull();
    expect(container.querySelector(".card")).toBeNull();
  });

  it("mỗi món còn lại là MỘT hàng có MỘT liên kết, đúng đường dẫn, có hình nhỏ, nói rõ cách dùng + quy mô", async () => {
    const { container } = await dung(DISC);
    const hang = Array.from(container.querySelectorAll<HTMLElement>(".ggd-mo-hang"));
    expect(hang).toHaveLength(3);
    const thay = hang.map((li) => {
      const lk = within(li).getAllByRole("link");
      expect(lk).toHaveLength(1);
      expect(li.querySelector(".ggd-mo-xem, .ggd-mo-sticker")).not.toBeNull();
      return [lk[0]!.getAttribute("href"), li.querySelector("p")!.textContent];
    });
    expect(thay).toEqual([
      ["/goc-gia-dinh/qua/disc/cam-nang", "Đọc trên web · quy mô cam-nang"],
      ["/goc-gia-dinh/qua/disc/the", "Tải ảnh về máy · quy mô the"],
      ["/goc-gia-dinh/qua/disc/tro-choi", "Chơi trên web · quy mô tro-choi"],
    ]);
  });

  it("CSS: liên kết của hàng phủ CẢ hàng, hàng cao ≥ 44px, có viền khi dùng bàn phím", () => {
    const css = readFileSync(resolve(process.cwd(), "app/(public)/pub-design/goc-gia-dinh-mo-qua.css"), "utf8");
    expect(css).toContain('.ggd-mo-lk::after{content:"";position:absolute;inset:0;');
    expect(css).toMatch(/\.ggd-mo-hang\{position:relative;[^}]*min-height:108px/);
    expect(css).toMatch(/\.ggd-mo-lk:focus-visible::after\{outline:3px solid/);
    expect(css).toMatch(/\.ggd-mon-ve\{[^}]*min-height:44px/);
  });

  it("một món duy nhất ⇒ không có mục «món nữa»", async () => {
    const { container } = await dung({ ...SK, mon: [mon("bang", "in")] });
    expect(container.querySelector(".ggd-mo-con")).toBeNull();
  });

  it("không món nào ⇒ có lời giải thích, không báo «đã sẵn sàng»", async () => {
    await dung({ ...SK, mon: [] });
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Chưa có món nào để mở");
    expect(document.body.textContent).toContain("Bộ «Bộ SK» hiện chưa có món nào đang mở");
  });

  it("không phiếu, không ô nhập, không đòi tư vấn; không có link ký thì nói đổi máy phải nhận lại", async () => {
    const { container } = await dung(SK);
    expect(container.querySelector("form, input")).toBeNull();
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
    expect(screen.getByRole("link", { name: "Món lich" })).toBeTruthy();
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
    const { container } = await dung(DISC);
    expect(anhDau(container)).toEqual(["/portal/sticker/qua.webp"]);
    expect(screen.queryByTestId("ggd-robot-cua-con")).toBeNull();
    expect(container.querySelector(".ggd-mo-dau")!.textContent).not.toMatch(/Rô |Robot của ba mẹ/);
  });

  it.each([
    ["một Robot", DON, ["Rô Giữ Nhịp"], [ANH_ROBOT.S]],
    ["hai Robot (pha)", PHA, ["Rô Xung Phong + Rô Giữ Nhịp"], [ANH_ROBOT.D, ANH_ROBOT.S]],
    ["ba xu hướng đồng đỉnh: đủ ba Robot, không chọn hai", { ...PHA, noiBat: [BON_NHOM[0], BON_NHOM[1]], diem: diem(100, 100, 100, 0) }, ["Rô Xung Phong + Rô Kể Chuyện + Rô Giữ Nhịp"], [ANH_ROBOT.D, ANH_ROBOT.I, ANH_ROBOT.S]],
  ])("%s: đúng Robot của CON, đọc từ máy", async (_ten, con, chu, anh) => {
    kho.set(KHOA_KET_QUA_V2, ketQua(con));
    const { container } = await dung(DISC);
    expect(screen.getByTestId("ggd-robot-cua-con").querySelector("b")!.textContent).toBe(chu[0]);
    const src = anhDau(container).map(decodeURIComponent);
    expect(src).toHaveLength(anh.length);
    anh.forEach((ma, i) => expect(src[i]).toContain(ma));
    expect(document.body.textContent).not.toContain("Robot của ba mẹ");
  });

  it("bộ KHÁC DISC không bao giờ đọc Robot của con dù máy đang có kết quả", async () => {
    kho.set(KHOA_KET_QUA_V2, ketQua(DON));
    const { container } = await dung(SK);
    expect(anhDau(container)).toEqual(["/portal/sticker/qua.webp"]);
    expect(document.body.textContent).not.toContain("Rô Giữ Nhịp");
  });

  it("mã nhóm lạ trong kho máy bị bỏ, không dựng ảnh bừa", () => {
    kho.set(KHOA_KET_QUA_V2, ketQua({ ok: true, loai: "don", noiBat: [{ ma: "Z", nhanVat: "Robot lạ" }], diem: diem(75, 25, 25, 0) }));
    expect(docHoSoTrenMay(window.sessionStorage)).toEqual({ coHoSo: true, robot: [] });
  });
});

describe("[GGD-WOW-04] hồ sơ DISC: nói thật về chỗ lưu", () => {
  it("còn kết quả ⇒ dặn lưu ngay (chỉ còn trong tab) và hình xem trước là hồ sơ của con", async () => {
    kho.set(KHOA_KET_QUA_V2, ketQua(DON));
    await dung(DISC);
    expect(screen.getByTestId("ggd-ho-so-con").textContent).toContain("chỉ còn trong tab này, đóng tab là mất");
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

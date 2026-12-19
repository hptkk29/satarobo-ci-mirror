// @vitest-environment jsdom
/**
 * [GGD-WOW-KQ-*] Màn kết quả V2: giá trị trước (ba ý → biểu đồ → việc tối nay, theo Figma 227:208970) → lời mời quà → phần gập. KHÔNG mất một chữ nào của
 * engine, ba ý là chuỗi nguyên văn, câu rào + cảnh báo độ tin cậy luôn nhìn thấy. Kết quả dựng bằng engine THẬT qua `chamCongKhai`.
 */
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { boDeChoKhach, type BoDeChoKhach } from "@/lib/disc/engine";
import { engineThat } from "@/lib/disc/engine-that";
import { chamCongKhai } from "@/lib/disc/ket-qua-cong-khai/cham";
import type { KetQuaCongKhai, KetQuaMotNguoi } from "@/lib/disc/ket-qua-cong-khai/kieu";
import { KHOA_KET_QUA_V2 } from "@/components/disc/may-v2";
import type { BoQua } from "@/lib/goc-gia-dinh/hop-dong";
import { doanCuaXuHuong, docTheoDiem, ghepDoiTheoDiem } from "@/lib/disc/chu-theo-diem";
import { CAU_KHONG_CHAN_DOAN, KetQuaV2, ManTomTat } from "./ket-qua";
import { HanhTrinhDiscV2 } from "./hanh-trinh-v2";
import { rutTomTat } from "@/lib/disc/ket-qua-cong-khai/tom-tat";

vi.mock("@/components/public/goc-gia-dinh/khoi-nhan-qua", () => ({ KhoiNhanQua: () => <section data-testid="moi-qua">mời quà</section> }));

const NAM = 2026;
const boPH = boDeChoKhach(engineThat, { vai: "PH", namSinh: NAM - 35, namNay: NAM }) as BoDeChoKhach;
const boHS = boDeChoKhach(engineThat, { vai: "HS", bacHoc: "5", namSinh: 2016, namNay: NAM }) as BoDeChoKhach;

/** Đáp án giả tất định theo hạt giống — dùng để tìm ra đủ ba dạng hồ sơ bằng chính bộ chấm. */
function traLoi(bo: BoDeChoKhach, hat: number) {
  let x = hat * 2654435761;
  const muc = (bo.thang ?? []).map((m) => m.gia);
  return Object.fromEntries(
    bo.cauHoi.map((c) => {
      x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
      return [c.id, muc[(x >>> 16) % muc.length]!];
    }),
  );
}

function cham(hatCon: number, phang = false): KetQuaCongKhai | null {
  const r = chamCongKhai(
    {
      con: { namSinh: 2016, bacHoc: "5" },
      bai: {
        phuHuynh: { maBoDe: boPH.ma, traLoi: traLoi(boPH, 7) },
        hocSinh: { maBoDe: boHS.ma, traLoi: phang ? Object.fromEntries(boHS.cauHoi.map((c) => [c.id, (boHS.thang ?? [])[Math.floor((boHS.thang ?? []).length / 2)]!.gia])) : traLoi(boHS, hatCon) },
      },
    },
    engineThat,
    NAM,
  );
  return r.ok ? r.ketQua : null;
}

function timDang(loai: "don" | "pha" | "deu"): KetQuaCongKhai {
  for (let hat = 1; hat < 6000; hat++) {
    const kq = cham(hat);
    if (kq?.hocSinh.ok && kq.hocSinh.loai === loai) return kq;
  }
  throw new Error(`không tìm được hồ sơ dạng ${loai}`);
}
const MAU = { don: timDang("don"), pha: timDang("pha"), deu: timDang("deu") };

const gon = (s: string) => s.replace(/\s+/g, " ").trim();

/** MỌI chuỗi của engine màn kết quả phải bày — trừ chữ luật «đi theo điểm» chủ ý bớt (từng dạng ghi tay ở `ket-qua-theo-diem.test.tsx`). */
function chuEngine(kq: KetQuaCongKhai): string[] {
  const motNguoi = (k: KetQuaMotNguoi) => {
    if (!k.ok) {
      // Báo cáo GIỚI HẠN (02/12): chữ do MÁY CHỦ dựng, UI vẽ từng phần (tiêu đề · lý do · lưu ý · gợi ý) — không còn một chuỗi `thongBao` liền.
      const g = (k as { gioiHan?: { tieuDe: string; lyDo: string; luuY: string; goiY: { noiDung: string }[] } }).gioiHan;
      return g ? [g.tieuDe, g.lyDo, g.luuY, ...g.goiY.map((x) => x.noiDung)] : [k.thongBao];
    }
    const cd = docTheoDiem(k, kq.nhom);
    return [...k.canhBao, ...(cd.vietPhanMot ? [k.trongNhuTheNao, k.diemManh, cd.choCanDeY ?? ""] : [])];
  };
  const con = kq.hocSinh;
  const ds = [...motNguoi(con), ...motNguoi(kq.phuHuynh)];
  if (con.ok) {
    const noi = con.bonNhom.filter((l) => con.noiBat.some((n) => n.ma === l.ma));
    const cd = docTheoDiem(con, kq.nhom);
    ds.push(con.cauRao, CAU_KHONG_CHAN_DOAN, ...(cd.pha ? [cd.pha.tieuDe, cd.pha.than] : []), cd.tieuDe, ...cd.neuTen.map((n) => n.nhanVat));
    ds.push(...(cd.vietPhanMot ? noi.map((l) => l.bieuHien) : []), ...cd.cauHoi, ...con.bonNhom.flatMap((l) => doanCuaXuHuong(con.diem, l)));
    const lk = cd.loiKhuyen;
    if (lk) ds.push(lk.noiTheNao, ...lk.cauNenNoi, ...lk.cauNenTranh, lk.khiCangThang, lk.boMeChinh, lk.kyNangThem, lk.cungHocTheNao, lk.motViecToiNay);
  }
  const ph = kq.phuHuynh;
  const tuMinh = ph.ok ? docTheoDiem(ph, kq.nhom).tuMinh : null;
  if (tuMinh) ds.push(tuMinh.khiCangThang, tuMinh.tapThem, tuMinh.motViecToiNay);
  const ghep = ghepDoiTheoDiem(kq);
  if (ghep) ds.push(ghep.moTa, ghep.ratGiongNhau ?? "", ...ghep.choVenh.flatMap((v) => [v.choBoMe, v.thoaThuan]));
  return ds.filter(Boolean);
}

const dung = (kq: KetQuaCongKhai) => render(<KetQuaV2 ketQua={kq} onLamBaiConLai={() => {}} loiMoiQua={<div data-testid="moi-qua">mời quà</div>} />);
const truoc = (a: Element, b: Element) => !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

afterEach(cleanup);

describe.each(["don", "pha", "deu"] as const)("[GGD-WOW-KQ] hồ sơ dạng %s", (dang) => {
  const kq = MAU[dang];
  const con = kq.hocSinh as Extract<KetQuaMotNguoi, { ok: true }>;

  it("đủ MỌI chữ của engine trong trang (kể cả phần đang gập)", () => {
    dung(kq);
    const chu = gon(screen.getByTestId("disc-v2-ket-qua").textContent!);
    for (const s of chuEngine(kq)) expect(chu, s.slice(0, 60)).toContain(gon(s));
  });

  it("thứ tự: ba ý → biểu đồ → (việc tối nay) → lời mời quà → mọi mục gập", () => {
    const { container } = dung(kq);
    const bieuDo = container.querySelector("figure")!;
    const baY = screen.getByTestId("disc-v2-ba-y");
    const moi = screen.getByTestId("moi-qua");
    const gap = Array.from(container.querySelectorAll("details"));
    expect(gap.length).toBeGreaterThanOrEqual(3);
    expect(truoc(baY, bieuDo)).toBe(true);
    expect(truoc(bieuDo, moi)).toBe(true);
    for (const d of gap) expect(truoc(moi, d)).toBe(true);
    for (const d of gap) expect(d.open).toBe(false);
    const viec = screen.queryByTestId("disc-v2-viec-toi-nay");
    if (con.loiKhuyen) {
      expect(viec!.querySelector("p")!.textContent).toBe(con.loiKhuyen.motViecToiNay);
      expect(truoc(bieuDo, viec!) && truoc(viec!, moi)).toBe(true);
      expect(viec!.closest("details")).toBeNull();
    } else expect(viec).toBeNull();
  });

  it("trước lời mời quà KHÔNG có đoạn diễn giải dài nào lọt ra ngoài", () => {
    const { container } = dung(kq);
    const chuNgoaiGap = gon(
      Array.from(container.querySelectorAll(".dv2-kq:not(.dv2-them)"))
        .map((e) => e.textContent)
        .join(" "),
    );
    for (const s of [con.trongNhuTheNao, con.diemManh, con.choCanDeY, con.loiKhuyen?.noiTheNao ?? "", con.pha?.than ?? ""].filter(Boolean)) {
      expect(chuNgoaiGap).not.toContain(gon(s));
    }
  });

  it("câu rào + cảnh báo độ tin cậy nhìn thấy được, câu rào KHÔNG bị tô nổi", () => {
    const { container } = dung(kq);
    const rao = screen.getByTestId("disc-v2-rao");
    expect(rao.textContent).toContain("không phải chẩn đoán tâm lý");
    expect(rao.textContent).toContain(con.cauRao);
    expect(rao.closest("details")).toBeNull();
    expect(rao.querySelector("strong, b, mark, em")).toBeNull();
    expect(truoc(container.querySelector("figure")!, rao)).toBe(true);
    for (const c of con.canhBao) {
      const o = Array.from(container.querySelectorAll(".dnote.am")).find((e) => e.textContent!.includes(c))!;
      expect(o.closest("details")).toBeNull();
    }
  });
});

describe("[GGD-WOW-KQ] ba ý là chuỗi NGUYÊN VĂN của engine", () => {
  it.each(["don", "pha"] as const)("%s: dòng tóm tắt nhóm đứng đầu + một câu nên nói + một câu nên tránh", (dang) => {
    const con = MAU[dang].hocSinh as Extract<KetQuaMotNguoi, { ok: true }>;
    dung(MAU[dang]);
    const y = Array.from(screen.getByTestId("disc-v2-ba-y").querySelectorAll("dd")).map((d) => d.textContent);
    expect(y).toEqual([con.noiBat[0]!.motDong, con.loiKhuyen!.cauNenNoi[0], con.loiKhuyen!.cauNenTranh[0]]);
  });

  it("phổ đều: đúng ba câu hỏi của engine, không gán nhóm, không lặp ở phần gập", () => {
    const con = MAU.deu.hocSinh as Extract<KetQuaMotNguoi, { ok: true }>;
    dung(MAU.deu);
    const y = Array.from(screen.getByTestId("disc-v2-ba-y").querySelectorAll("li")).map((d) => d.textContent);
    expect(y).toEqual(con.cauHoiToiNay);
    expect(screen.getByTestId("disc-v2-ket-qua").textContent!.split(con.cauHoiToiNay[0]!)).toHaveLength(2);
    expect(screen.queryByTestId("disc-v2-ten-robot")).toBeNull();
  });

  it("bài của con chưa đủ: vẫn có lời mời quà đứng sau phần giải thích, không dựng ba ý", () => {
    const kq = cham(1, true)!;
    expect(kq.hocSinh.ok).toBe(false);
    dung(kq);
    expect(screen.queryByTestId("disc-v2-ba-y")).toBeNull();
    expect(truoc(screen.getByRole("heading", { level: 1 }), screen.getByTestId("moi-qua"))).toBe(true);
    // Báo cáo GIỚI HẠN (Owner 02/12): lý do, lưu ý và gợi ý do máy chủ dựng hiện NGUYÊN VĂN từng khối (không còn «thongBao» gộp một đoạn).
    const con = kq.hocSinh;
    if (con.ok) throw new Error("phải là phía giới hạn");
    const hien = gon(screen.getByTestId("disc-v2-ket-qua").textContent!);
    for (const s of [con.gioiHan.tieuDe, con.gioiHan.lyDo, con.gioiHan.luuY, ...con.gioiHan.goiY.map((g) => g.noiDung)]) expect(hien).toContain(gon(s));
    expect(screen.queryByRole("button", { name: /Xem lại câu trả lời|Làm lại/i })).toBeNull();
  });
});

describe("[GGD-WOW-KQ-TAB] hai tab «Kết quả của con / của ba/mẹ»", () => {
  const trangThai = (c: HTMLElement) => ({
    chon: screen.getAllByRole("tab").map((t) => t.getAttribute("aria-selected")),
    // `true` = đang ẩn trên màn hình.
    an: [screen.getByTestId("disc-v2-phan-con"), c.querySelector(".dv2-moi")!, c.querySelector(".dv2-them")!, screen.getByTestId("disc-v2-phan-ba-me")].map((e) => e.getAttribute("data-an")),
  });
  const CON_DANG_MO = { chon: ["true", "false"], an: ["false", "false", "false", "true"] };
  const PH_DANG_MO = { chon: ["false", "true"], an: ["true", "true", "true", "false"] };

  it("mặc định tab của con; mỗi tab trỏ đúng vùng của nó; đổi tab chỉ đổi phần ẩn/hiện, KHÔNG chữ nào rời khỏi trang", () => {
    const { container } = dung(MAU.pha);
    const tab = screen.getAllByRole("tab");
    expect(tab.map((t) => t.textContent)).toEqual(["Kết quả của con", "Kết quả của ba/mẹ"]);
    for (const t of tab) {
      const vung = document.getElementById(t.getAttribute("aria-controls")!)!;
      expect(vung.getAttribute("role")).toBe("tabpanel");
      expect(vung.getAttribute("aria-labelledby")).toBe(t.id);
    }
    expect(trangThai(container)).toEqual(CON_DANG_MO);
    const chu = screen.getByTestId("disc-v2-ket-qua").textContent;
    act(() => tab[1]!.click());
    expect(trangThai(container)).toEqual(PH_DANG_MO);
    expect(screen.getByTestId("disc-v2-ket-qua").textContent).toBe(chu);
    act(() => tab[0]!.click());
    expect(trangThai(container)).toEqual(CON_DANG_MO);
  });

  it("bàn phím: mũi tên / End / Home vừa chọn vừa dời tiêu điểm; chỉ tab đang chọn nằm trong thứ tự Tab", () => {
    const { container } = dung(MAU.pha);
    const tab = screen.getAllByRole("tab") as HTMLButtonElement[];
    const bam = (el: Element, key: string) => act(() => void fireEvent.keyDown(el, { key }));
    tab[0]!.focus();
    bam(tab[0]!, "ArrowRight");
    expect([document.activeElement, trangThai(container)]).toEqual([tab[1], PH_DANG_MO]);
    expect(tab.map((t) => t.tabIndex)).toEqual([-1, 0]);
    bam(tab[1]!, "ArrowRight");
    expect([document.activeElement, trangThai(container)]).toEqual([tab[0], CON_DANG_MO]);
    bam(tab[0]!, "End");
    expect(document.activeElement).toBe(tab[1]);
    bam(tab[1]!, "Home");
    expect([document.activeElement, trangThai(container)]).toEqual([tab[0], CON_DANG_MO]);
  });

  it("phần ba/mẹ đứng CUỐI trong trang (sau lời mời quà và mọi phần của con) — không có đoạn dài nào của ba/mẹ chen trước lời mời", () => {
    const { container } = dung(MAU.pha);
    const ph = screen.getByTestId("disc-v2-phan-ba-me");
    expect(screen.getByTestId("disc-v2-ket-qua").lastElementChild).toBe(ph);
    expect(truoc(screen.getByTestId("moi-qua"), ph)).toBe(true);
    for (const d of Array.from(container.querySelectorAll("details"))) expect(truoc(d, ph)).toBe(true);
    expect(ph.querySelector("details")).toBeNull();
  });

  it("phần ẩn theo tab chỉ ẩn trên màn hình; P0 02/12: KHÔNG còn luật in riêng cho thanh tab / tiêu đề chỉ-in", () => {
    const css = readFileSync("app/(public)/pub-design/disc-v2.css", "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    const luat = css.split(/\r?\n/).filter((d) => d.includes("[data-an"));
    expect(luat).toEqual(['@media screen{.page .dv2-kq-bao>[data-an="true"]{display:none!important}}']);
    expect(css).not.toContain(".dv2-kq .dv2-chi-in{display:block}");
    expect(css).toContain(":where(.page) .dv2-chi-in{display:none}");
    // Không dùng thuộc tính `hidden`: preflight của Tailwind ẩn nó bằng `!important`, bản in sẽ không mở lại được.
    const { container } = dung(MAU.pha);
    expect(container.querySelector("[hidden]")).toBeNull();
  });

  it("bài của con chưa đủ: vẫn có hai tab; phần ba/mẹ đủ chữ trong tab của nó; không dựng mục «Đọc thêm» rỗng", () => {
    const kq = cham(1, true)!;
    const { container } = dung(kq);
    expect(screen.getAllByRole("tab")).toHaveLength(2);
    const ph = kq.phuHuynh as Extract<KetQuaMotNguoi, { ok: true }>;
    expect(gon(screen.getByTestId("disc-v2-phan-ba-me").textContent!)).toContain(gon(docTheoDiem(ph, kq.nhom).tieuDe));
    const them = container.querySelector(".dv2-them");
    if (them) expect(them.querySelector("details")).not.toBeNull();
  });
});

describe("[GGD-WOW-KQ] P0 02/12: không còn xử lý riêng cho bản in", () => {
  it("beforeprint KHÔNG tự mở các mục gập (không còn đường in báo cáo đầy đủ)", () => {
    const { container } = dung(MAU.pha);
    const gap = Array.from(container.querySelectorAll("details"));
    act(() => void window.dispatchEvent(new Event("beforeprint")));
    expect(gap.some((d) => d.open)).toBe(false);
  });
});

describe("[GGD-WOW-KQ] hành trình đặt lời mời quà ĐÚNG chỗ", () => {
  beforeEach(() => {
    const map = new Map<string, string>([[KHOA_KET_QUA_V2, JSON.stringify({ v: 2, ketQua: rutTomTat(MAU.pha) })]]);
    Object.defineProperty(window, "sessionStorage", {
      configurable: true,
      value: { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => void map.set(k, v), removeItem: (k: string) => void map.delete(k) },
    });
  });

  it("P0 02/12: màn công khai là TÓM TẮT (không biểu đồ, không mục gập, không tab ba/mẹ); khối nhận quà đứng SAU tóm tắt, đúng một lần", async () => {
    const bo: BoQua = { nguon: "disc", ten: "b", moTa: "m", phienBan: "1", mon: [] };
    const { container } = render(<HanhTrinhDiscV2 boDePH={boPH} namNay={NAM} boQua={bo} />);
    await act(async () => {});
    expect(screen.getAllByTestId("moi-qua")).toHaveLength(1);
    const moi = screen.getByTestId("moi-qua");
    expect(truoc(screen.getByTestId("disc-v2-rao"), moi)).toBe(true);
    expect(container.querySelector("details")).toBeNull();
    expect(container.querySelector(".dv2-bieu")).toBeNull();
    expect(screen.queryByRole("tab")).toBeNull();
    expect(screen.queryByTestId("disc-v2-phan-ba-me")).toBeNull();
    expect(screen.getByTestId("disc-v2-ten-robot")).toBeTruthy();
  });
});

describe("[GGD-WOW-KQ] tiêu đề không bị hiệu ứng cuộn của site giấu", () => {
  // `ggd2-token.css` chỉ tắt hiệu ứng cho tiêu đề CÓ thuộc tính class (`.ggd2 :is(h1,h2,h3)[class]`); `fx.js` ẩn mọi `main h1, main h2` còn lại tới khi cuộn tới.
  it.each(["don", "pha", "deu"] as const)("%s: mọi h1/h2 của màn kết quả đều có class", (dang) => {
    const { container } = dung(MAU[dang]);
    const td = Array.from(container.querySelectorAll("h1,h2"));
    expect(td.length).toBeGreaterThanOrEqual(3);
    expect(td.filter((h) => !h.getAttribute("class")).map((h) => h.textContent)).toEqual([]);
  });
});
describe("[HF4-TT-CAU-HOI] màn TÓM TẮT: «Câu hỏi tối nay» lấy đúng câu máy chủ đã duyệt (cauHoi), không rỗng", () => {
  it.each(["don", "pha", "deu"] as const)("%s", (dang) => {
    const tt = rutTomTat(MAU[dang]);
    const con = tt.hocSinh;
    if (!con.ok) throw new Error("mẫu phải ok");
    expect(con.cauHoi.length).toBeGreaterThan(0);
    render(<ManTomTat ketQua={tt} />);
    const khoi = screen.getByTestId("disc-v2-cau-hoi-toi-nay");
    const ds = Array.from(khoi.querySelectorAll("li")).map((l) => l.textContent);
    expect(ds).toEqual(con.cauHoi);
    expect(ds).toEqual(docTheoDiem(MAU[dang].hocSinh as Extract<KetQuaMotNguoi, { ok: true }>, MAU[dang].nhom).cauHoi);
  });
});

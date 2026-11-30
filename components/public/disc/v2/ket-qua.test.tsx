// @vitest-environment jsdom
/**
 * [GGD-WOW-KQ-*] Màn kết quả V2: giá trị trước (biểu đồ → ba ý → việc tối nay) → lời mời quà → phần gập. KHÔNG mất một chữ nào của
 * engine, ba ý là chuỗi nguyên văn, câu rào + cảnh báo độ tin cậy luôn nhìn thấy. Kết quả dựng bằng engine THẬT qua `chamCongKhai`.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import { boDeChoKhach, type BoDeChoKhach } from "@/lib/disc/engine";
import { engineThat } from "@/lib/disc/engine-that";
import { chamCongKhai } from "@/lib/disc/ket-qua-cong-khai/cham";
import type { KetQuaCongKhai, KetQuaMotNguoi } from "@/lib/disc/ket-qua-cong-khai/kieu";
import { KHOA_KET_QUA_V2 } from "@/components/disc/may-v2";
import type { BoQua } from "@/lib/goc-gia-dinh/hop-dong";
import { doanCuaXuHuong, docTheoDiem, ghepDoiTheoDiem } from "@/lib/disc/chu-theo-diem";
import { CAU_KHONG_CHAN_DOAN, KetQuaV2 } from "./ket-qua";
import { HanhTrinhDiscV2 } from "./hanh-trinh-v2";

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
    if (!k.ok) return [k.thongBao];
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

  it("thứ tự: biểu đồ → ba ý → (việc tối nay) → lời mời quà → mọi mục gập", () => {
    const { container } = dung(kq);
    const bieuDo = container.querySelector("figure")!;
    const baY = screen.getByTestId("disc-v2-ba-y");
    const moi = screen.getByTestId("moi-qua");
    const gap = Array.from(container.querySelectorAll("details"));
    expect(gap.length).toBeGreaterThanOrEqual(3);
    expect(truoc(bieuDo, baY)).toBe(true);
    expect(truoc(baY, moi)).toBe(true);
    for (const d of gap) expect(truoc(moi, d)).toBe(true);
    for (const d of gap) expect(d.open).toBe(false);
    const viec = screen.queryByTestId("disc-v2-viec-toi-nay");
    if (con.loiKhuyen) {
      expect(viec!.querySelector("p")!.textContent).toBe(con.loiKhuyen.motViecToiNay);
      expect(truoc(baY, viec!) && truoc(viec!, moi)).toBe(true);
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
    for (const s of chuEngine(kq)) expect(gon(screen.getByTestId("disc-v2-ket-qua").textContent!)).toContain(gon(s));
  });
});

describe("[GGD-WOW-KQ] in giấy", () => {
  it("trước khi in mở hết, in xong trả đúng trạng thái người đọc đang để", () => {
    const { container } = dung(MAU.pha);
    const gap = Array.from(container.querySelectorAll("details"));
    gap[1]!.open = true;
    act(() => void window.dispatchEvent(new Event("beforeprint")));
    // Trình duyệt bắn lần hai cho cùng một lượt in: không được quên mục nào do trang tự mở.
    act(() => void window.dispatchEvent(new Event("beforeprint")));
    expect(gap.every((d) => d.open)).toBe(true);
    act(() => void window.dispatchEvent(new Event("afterprint")));
    expect(gap.map((d) => d.open)).toEqual(gap.map((_, i) => i === 1));
  });
});

describe("[GGD-WOW-KQ] hành trình đặt lời mời quà ĐÚNG chỗ", () => {
  beforeEach(() => {
    const map = new Map<string, string>([[KHOA_KET_QUA_V2, JSON.stringify({ v: 1, ketQua: MAU.pha })]]);
    Object.defineProperty(window, "sessionStorage", {
      configurable: true,
      value: { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => void map.set(k, v), removeItem: (k: string) => void map.delete(k) },
    });
  });

  it("khối nhận quà đứng sau «Việc tối nay» và TRƯỚC phần gập, đúng một lần", async () => {
    const bo: BoQua = { nguon: "disc", ten: "b", moTa: "m", phienBan: "1", mon: [] };
    const { container } = render(<HanhTrinhDiscV2 boDePH={boPH} namNay={NAM} boQua={bo} />);
    await act(async () => {});
    expect(screen.getAllByTestId("moi-qua")).toHaveLength(1);
    const moi = screen.getByTestId("moi-qua");
    expect(truoc(screen.getByTestId("disc-v2-viec-toi-nay"), moi)).toBe(true);
    expect(truoc(moi, container.querySelector("details")!)).toBe(true);
  });
});

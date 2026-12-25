// @vitest-environment jsdom
/**
 * [GGD-KQ-DIEM] QA 30/11/2026: MÀN KẾT QUẢ web còn tả ngược với điểm (4×100 mà «Cẩn trọng 100/100» bị gọi «Nhẹ ở nhóm này»; 100/0/0/0 mà
 * Ảnh hưởng 0 «làm việc đó rất tự nhiên»). Engine chọn đoạn theo THỨ HẠNG; luật theo ĐIỂM phải là MỘT hàm dùng chung với tệp hồ sơ.
 * Kỳ vọng ghi TAY cho từng dạng; điểm và chữ là kết quả chấm THẬT, màn là `KetQuaV2` thật.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { engineThat } from "@/lib/disc/engine-that";
import { chamCongKhai } from "@/lib/disc/ket-qua-cong-khai/cham";
import type { KetQuaMotNguoi, MaNhom } from "@/lib/disc/ket-qua-cong-khai/kieu";
import { CHI_GHI_DIEM_MAN, MOT_NUA_CAP_DUOI_GIUA_THANG, NOI_BAT_DUOI_GIUA_THANG } from "@/lib/disc/chu-theo-diem";
import { chuCuaKhoi, trangHoSoCuaCon } from "@/lib/goc-gia-dinh/qua/disc-ho-so";
import { mucCua, NAM_MAU, traLoi } from "@/lib/goc-gia-dinh/qua/disc-ho-so.mau";
import { KetQuaV2 } from "./ket-qua";

vi.mock("@/components/public/goc-gia-dinh/khoi-nhan-qua", () => ({ KhoiNhanQua: () => null }));
afterEach(cleanup);

type Duoc = Extract<KetQuaMotNguoi, { ok: true }>;
const NHOM = ["D", "I", "S", "C"] as const;
const CON = { namSinh: 2012, bacHoc: "8" } as const; // thang 5 mức: mức 1..5 ⇒ 0 · 25 · 50 · 75 · 100
type Muc = Record<MaNhom, number>;

/** Chấm thật: mọi câu của mỗi xu hướng chọn đúng một mức, cho cả con và (tuỳ chọn) ba/mẹ. */
function cham(mucCon: Muc | ((t: MaNhom, thu: number) => number), mucPH?: Muc) {
  const ph = engineThat.chonBoDe({ vai: "PH", namSinh: NAM_MAU - 35, namNay: NAM_MAU })!;
  const hs = engineThat.chonBoDe({ vai: "HS", ...CON, namNay: NAM_MAU })!;
  const thangPH = (m: number, max: number) => Math.round(1 + ((m - 1) / 4) * (max - 1));
  const r = chamCongKhai(
    {
      con: CON,
      bai: {
        phuHuynh: { maBoDe: ph.ma, traLoi: traLoi(ph.ma, mucPH ? (t, _thu, max) => thangPH(mucPH[t], max) : mucCua("don-S")) },
        hocSinh: { maBoDe: hs.ma, traLoi: traLoi(hs.ma, (t, thu) => (typeof mucCon === "function" ? mucCon(t, thu) : mucCon[t])) },
      },
    },
    engineThat,
    NAM_MAU,
  );
  if (!r.ok || !r.ketQua.hocSinh.ok) throw new Error("lượt mẫu phải chấm được");
  return { kq: r.ketQua, k: r.ketQua.hocSinh };
}

const gon = (s: string) => s.replace(/\s+/g, " ").trim();
const chuMan = () => gon(screen.getByTestId("disc-v2-ket-qua").textContent!);
const doanCua = (l: Duoc["bonNhom"][number]) => [l.than, ...(l.choCanDeY ? [l.choCanDeY] : [])];
const dung = (kq: ReturnType<typeof cham>["kq"]) => render(<KetQuaV2 ketQua={kq} onLamBaiConLai={() => {}} />);

/** Mục «Đọc về cả bốn xu hướng»: mỗi xu hướng → tiêu đề + các đoạn đang bày. */
function mucBonXuHuong() {
  const muc = Array.from(document.querySelectorAll("details")).find((d) => d.querySelector("summary")!.textContent === "Đọc về cả bốn xu hướng")!;
  return {
    muc,
    hang: Array.from(muc.querySelectorAll("h3")).map((h) => ({ tieuDe: h.textContent!, doan: Array.from(h.parentElement!.querySelectorAll("p")).map((p) => p.textContent!) })),
  };
}

const DANG: readonly [string, Muc, readonly number[], Record<MaNhom, "chu" | "diem">][] = [
  ["QA: bốn trục đều 100", { D: 5, I: 5, S: 5, C: 5 }, [100, 100, 100, 100], { D: "diem", I: "diem", S: "diem", C: "diem" }],
  ["QA: D100 / I0 / S0 / C0", { D: 5, I: 1, S: 1, C: 1 }, [100, 0, 0, 0], { D: "chu", I: "diem", S: "diem", C: "diem" }],
  ["QA: D = I = 100, còn lại 0", { D: 5, I: 5, S: 1, C: 1 }, [100, 100, 0, 0], { D: "chu", I: "chu", S: "diem", C: "diem" }],
  ["bốn trục đều 0", { D: 1, I: 1, S: 1, C: 1 }, [0, 0, 0, 0], { D: "diem", I: "diem", S: "diem", C: "diem" }],
  ["phân bố 75/50/25/0 (thấp nhất duy nhất cũng chỉ ghi điểm — L7-01)", { D: 4, I: 3, S: 2, C: 1 }, [75, 50, 25, 0], { D: "chu", I: "chu", S: "diem", C: "diem" }],
  ["ba đồng đỉnh, một thấp nhất", { D: 5, I: 5, S: 5, C: 2 }, [100, 100, 100, 25], { D: "chu", I: "chu", S: "chu", C: "diem" }],
  ["xu hướng đứng đầu vẫn dưới giữa thang 25/0/0/0", { D: 2, I: 1, S: 1, C: 1 }, [25, 0, 0, 0], { D: "diem", I: "diem", S: "diem", C: "diem" }],
];

describe("[GGD-KQ-DIEM-01] «Đọc về cả bốn xu hướng» đi theo điểm", () => {
  it.each(DANG)("%s", (_ten, muc, diem, mong) => {
    const { kq, k } = cham(muc);
    expect(NHOM.map((m) => k.diem[m])).toEqual([...diem]);
    dung(kq);
    const { muc: khung, hang } = mucBonXuHuong();
    expect(hang).toHaveLength(4);
    for (const l of k.bonNhom) {
      const ten = kq.nhom.find((n) => n.ma === l.ma)!.ten;
      const h = hang.find((x) => x.tieuDe === `${ten} (${k.diem[l.ma]}/100)`);
      expect(h, `tiêu đề kèm điểm của ${ten}`).toBeDefined();
      expect([l.ma, h!.doan]).toEqual([l.ma, mong[l.ma] === "chu" ? doanCua(l) : []]);
      // Bị giữ lại thì không được lọt vào BẤT CỨ chỗ nào của màn.
      if (mong[l.ma] === "diem") for (const c of doanCua(l)) expect(chuMan()).not.toContain(gon(c));
    }
    expect(gon(khung.textContent!).split(CHI_GHI_DIEM_MAN).length - 1).toBe(Object.values(mong).includes("diem") ? 1 : 0);
  });

  it("đối chứng dương: engine VẪN đưa đúng các câu QA đã thấy", () => {
    const a = cham({ D: 5, I: 5, S: 5, C: 5 }).k.bonNhom.find((l) => l.ma === "C")!;
    expect(a.than).toContain("Nhẹ ở nhóm này");
    const b = cham({ D: 5, I: 1, S: 1, C: 1 }).k;
    expect(b.bonNhom.find((l) => l.ma === "I")!.than).toContain("rất tự nhiên");
    expect(b.bonNhom.find((l) => l.ma === "S")!.than).toContain("chỗ dựa");
  });
});

describe("[GGD-KQ-DIEM-02] đoạn viết cho xu hướng nổi bật: chỉ khi xu hướng đó từ giữa thang trở lên", () => {
  const phanMot = (k: Duoc) => [k.trongNhuTheNao, k.diemManh, k.choCanDeY, ...(k.pha ? [k.pha.than] : []), ...k.bonNhom.filter((l) => k.noiBat.some((n) => n.ma === l.ma)).map((l) => l.bieuHien)];
  const hoSo = (kq: ReturnType<typeof cham>["kq"], k: Duoc) => gon(trangHoSoCuaCon(kq, k, "", "RAO").flatMap((p) => p.khoi.flatMap(chuCuaKhoi)).join("\n"));

  it.each([
    ["25/0/0/0 (một nhóm đứng đầu dưới giữa thang)", { D: 2, I: 1, S: 1, C: 1 }],
    ["25/25/0/0 (pha dưới giữa thang)", { D: 2, I: 2, S: 1, C: 1 }],
  ] as const)("%s ⇒ màn và hồ sơ đều không viết thế mạnh / chỗ cần để ý, có câu nói rõ", (_t, muc) => {
    const { kq, k } = cham(muc);
    expect(k.loai).not.toBe("deu");
    dung(kq);
    for (const s of [k.diemManh, k.choCanDeY, k.trongNhuTheNao, ...(k.pha ? [k.pha.than] : [])]) {
      expect(chuMan(), s.slice(0, 50)).not.toContain(gon(s));
      expect(hoSo(kq, k), s.slice(0, 50)).not.toContain(gon(s));
    }
    for (const l of k.bonNhom.filter((x) => k.noiBat.some((n) => n.ma === x.ma))) expect(chuMan()).not.toContain(gon(l.bieuHien));
    expect(chuMan()).toContain(NOI_BAT_DUOI_GIUA_THANG);
    expect(hoSo(kq, k)).toContain(NOI_BAT_DUOI_GIUA_THANG);
  });

  it("pha mà CHỈ MỘT trong hai xu hướng nổi bật tới giữa thang ⇒ vẫn không viết (đoạn pha nói về cả hai)", () => {
    // D xen mức 4 / mức 2 (trung bình đúng 50); I cũng vậy nhưng câu đầu thấp hơn một nấc ⇒ 45,8: kém D dưới 8 điểm. (Cả bài mức giữa thì engine không chấm.)
    const xen = (thu: number) => (thu % 2 ? 2 : 4);
    const { kq, k } = cham((t, thu) => (t === "D" ? xen(thu) : t === "I" ? (thu === 0 ? 3 : xen(thu)) : 1));
    expect(k.loai).toBe("pha");
    expect([k.diem.D, k.diem.I < 50, k.diem.D - k.diem.I < 8]).toEqual([50, true, true]);
    dung(kq);
    for (const s of [k.diemManh, k.choCanDeY, k.pha!.than]) {
      expect(chuMan()).not.toContain(gon(s));
      expect(hoSo(kq, k)).not.toContain(gon(s));
    }
    expect(chuMan()).toContain(MOT_NUA_CAP_DUOI_GIUA_THANG); // xu hướng đứng đầu đúng 50: không được nói nó «dưới giữa thang»
  });

  it.each([
    ["đối chứng: đứng đầu ở đúng giữa thang 50/0/0/0", { D: 3, I: 1, S: 1, C: 1 }],
    ["đối chứng: hai đồng đỉnh 100/100/0/0 (giữ phần viết, chỉ bỏ đoạn pha có thứ tự)", { D: 5, I: 5, S: 1, C: 1 }],
    ["đối chứng: phổ đều từ giữa thang trở lên dùng câu trung tính sẵn có của engine (4×75)", { D: 4, I: 4, S: 4, C: 4 }],
  ] as const)("%s ⇒ giữ nguyên phần viết, không có câu thay", (_t, muc) => {
    const { kq, k } = cham(muc);
    dung(kq);
    for (const s of phanMot(k).filter((c) => c !== k.pha?.than)) expect(chuMan(), s.slice(0, 50)).toContain(gon(s));
    expect(chuMan()).not.toContain(NOI_BAT_DUOI_GIUA_THANG);
    expect(hoSo(kq, k)).toContain(gon(k.diemManh));
  });

  it("phần «Kết quả của ba/mẹ» cùng một luật", () => {
    const duoi = cham({ D: 5, I: 1, S: 1, C: 1 }, { D: 2, I: 1, S: 1, C: 1 }).kq;
    const ph = duoi.phuHuynh as Duoc;
    expect(ph.ok && ph.loai !== "deu" && ph.noiBat.some((n) => ph.diem[n.ma] < 50)).toBe(true);
    dung(duoi);
    expect(chuMan()).not.toContain(gon(ph.diemManh));
    expect(chuMan()).toContain(NOI_BAT_DUOI_GIUA_THANG);
    cleanup();
    const tren = cham({ D: 5, I: 1, S: 1, C: 1 }, { D: 5, I: 1, S: 1, C: 1 }).kq;
    dung(tren);
    expect(chuMan()).toContain(gon((tren.phuHuynh as Duoc).diemManh));
    expect(chuMan()).not.toContain(NOI_BAT_DUOI_GIUA_THANG);
  });
});

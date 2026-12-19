/**
 * [GGD-HOSO-DIEM] Hồ sơ Robot: câu KHẲNG ĐỊNH về con phải đi theo ĐIỂM (QA 30/11/2026). Engine chọn chữ theo THỨ HẠNG, nên lượt 100/0/0/0
 * từng in «con làm việc đó rất tự nhiên» cho xu hướng 0/100. Kỳ vọng dưới đây ghi TAY cho từng dạng điểm; điểm là kết quả chấm THẬT.
 */
import { describe, expect, it } from "vitest";
import { engineThat } from "@/lib/disc/engine-that";
import { chamCongKhai } from "@/lib/disc/ket-qua-cong-khai/cham";
import type { KetQuaMotNguoi, MaNhom } from "@/lib/disc/ket-qua-cong-khai/kieu";
import { CHI_GHI_DIEM, chuCuaKhoi, trangHoSoCuaCon, type Khoi } from "./disc-ho-so";
import { DANG_QUET, ketQuaMau, LUA_MAU, mucCua, NAM_MAU, traLoi } from "./disc-ho-so.mau";

type Duoc = Extract<KetQuaMotNguoi, { ok: true }>;
const NHOM = ["D", "I", "S", "C"] as const;
const CON = { namSinh: 2012, bacHoc: "8" } as const; // thang 5 mức: mức 1..5 ⇒ 0 · 25 · 50 · 75 · 100

/** Chấm thật một lượt mà MỌI câu của mỗi xu hướng chọn đúng một mức. */
function chamTheoMuc(muc: Record<MaNhom, number>) {
  const ph = engineThat.chonBoDe({ vai: "PH", namSinh: NAM_MAU - 35, namNay: NAM_MAU })!;
  const hs = engineThat.chonBoDe({ vai: "HS", ...CON, namNay: NAM_MAU })!;
  const r = chamCongKhai(
    { con: CON, bai: { phuHuynh: { maBoDe: ph.ma, traLoi: traLoi(ph.ma, mucCua("don-S")) }, hocSinh: { maBoDe: hs.ma, traLoi: traLoi(hs.ma, (t) => muc[t]) } } },
    engineThat,
    NAM_MAU,
  );
  if (!r.ok || !r.ketQua.hocSinh.ok) throw new Error("lượt mẫu phải chấm được");
  return { kq: r.ketQua, k: r.ketQua.hocSinh };
}

const theCua = (trang: ReturnType<typeof trangHoSoCuaCon>) => trang.flatMap((p) => p.khoi).filter((x): x is Extract<Khoi, { k: "nhom" }> => x.k === "nhom");
const chuCaHoSo = (trang: ReturnType<typeof trangHoSoCuaCon>) => trang.flatMap((p) => p.khoi.flatMap(chuCuaKhoi)).join("\n");
const cauKhangDinh = (l: Duoc["bonNhom"][number]) => [l.than, ...(l.choCanDeY ? [l.choCanDeY] : [])];

describe("[GGD-HOSO-DIEM-01] từng dạng điểm: thẻ nào có nhận định, thẻ nào chỉ ghi điểm", () => {
  it.each([
    ["một trội hẳn 100/0/0/0", { D: 5, I: 1, S: 1, C: 1 }, [100, 0, 0, 0], { I: "diem", S: "diem", C: "diem" }],
    ["hai đồng đầu 100/100/0/0 (đồng đỉnh: giữ đủ bốn thẻ, không coi D là «đứng đầu»)", { D: 5, I: 5, S: 1, C: 1 }, [100, 100, 0, 0], { D: "chu", I: "chu", S: "diem", C: "diem" }],
    ["bốn bằng nhau ở 75", { D: 4, I: 4, S: 4, C: 4 }, [75, 75, 75, 75], { D: "diem", I: "diem", S: "diem", C: "diem" }],
    ["bốn bằng nhau ở 100", { D: 5, I: 5, S: 5, C: 5 }, [100, 100, 100, 100], { D: "diem", I: "diem", S: "diem", C: "diem" }],
    ["phân bố thường 75/50/25/0", { D: 4, I: 3, S: 2, C: 1 }, [75, 50, 25, 0], { I: "chu", S: "diem", C: "diem" }],
    ["thấp nhất DUY NHẤT cũng chỉ ghi điểm (L7-01)", { D: 5, I: 4, S: 4, C: 2 }, [100, 75, 75, 25], { I: "chu", S: "chu", C: "diem" }],
  ] as const)("%s", (_ten, muc, diem, mong) => {
    const { kq, k } = chamTheoMuc(muc);
    expect(NHOM.map((m) => k.diem[m])).toEqual([...diem]); // điểm chấm thật đúng dạng đang thử
    const trang = trangHoSoCuaCon(kq, k, "", "RAO");
    const the = theCua(trang);
    expect(the.map((t) => t.ma).sort()).toEqual(Object.keys(mong).sort());
    for (const t of the) {
      const l = k.bonNhom.find((x) => x.ma === t.ma)!;
      const kyVong = (mong as Record<string, string>)[t.ma];
      expect([t.ma, t.doan]).toEqual([t.ma, kyVong === "chu" ? cauKhangDinh(l) : []]);
      // Bị giữ lại thì câu đó không được lọt vào BẤT CỨ chỗ nào của hồ sơ (tệp ảnh vẽ từ đúng danh sách này).
      if (kyVong === "diem") for (const c of cauKhangDinh(l)) expect(chuCaHoSo(trang)).not.toContain(c);
    }
    const soLanGiaiThich = chuCaHoSo(trang).split(CHI_GHI_DIEM).length - 1;
    expect(soLanGiaiThich).toBe(Object.values(mong).includes("diem") ? 1 : 0);
  });

  it("đúng ca QA báo: 100/0/0/0 không còn chữ «rất tự nhiên» ở trang các xu hướng còn lại", () => {
    const { kq, k } = chamTheoMuc({ D: 5, I: 1, S: 1, C: 1 });
    expect(k.bonNhom.find((l) => l.ma === "I")!.than).toContain("rất tự nhiên"); // đối chứng dương: engine VẪN đưa câu đó
    expect(chuCaHoSo(trangHoSoCuaCon(kq, k, "", "RAO").slice(1))).not.toContain("rất tự nhiên");
  });
});

describe("[GGD-HOSO-DIEM-02] quét mọi dạng mẫu × ba lứa: không câu khẳng định nào cho xu hướng dưới giữa thang hoặc đồng điểm đáy", () => {
  it("quét đủ và có gặp cả hai loại thẻ", () => {
    let coChu = 0;
    let chiDiem = 0;
    const sai: string[] = [];
    for (const lua of LUA_MAU) {
      for (const dang of DANG_QUET) {
        const kq = ketQuaMau(dang, lua.con);
        const k = kq.hocSinh;
        if (!k.ok) continue;
        const ds = NHOM.map((m) => k.diem[m]);
        for (const t of theCua(trangHoSoCuaCon(kq, k, "", "RAO"))) {
          const d = k.diem[t.ma];
          const duoc = d >= 50 && d > Math.min(...ds);
          if (t.doan.length) coChu += 1;
          else chiDiem += 1;
          if (t.doan.length && !duoc) sai.push(`${lua.ten} ${dang} ${t.ma}=${d} CÓ chữ`);
          if (!t.doan.length && duoc) sai.push(`${lua.ten} ${dang} ${t.ma}=${d} MẤT chữ`);
        }
      }
    }
    expect(sai).toEqual([]);
    expect(coChu).toBeGreaterThan(10);
    expect(chiDiem).toBeGreaterThan(10);
  });
});

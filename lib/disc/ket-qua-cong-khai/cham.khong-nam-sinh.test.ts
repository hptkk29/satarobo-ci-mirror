/**
 * [PP-CHAM-*] `chamCongKhai` KHÔNG năm sinh (luồng DISC chỉ chọn lớp): bộ đề + lứa chữ theo LỚP, không dựng tuổi giả.
 * Đối chiếu với đường CÓ năm sinh chuẩn (sinh năm `NAM − (lớp + 5)`): ô khác nhau phải đúng danh sách đã khai — chỉ lớp 6 (tuổi chuẩn 11 < 12 ⇒ trước đây lứa TH, nay THCS).
 * Chấm bằng engine THẬT (không mock).
 */
import { describe, expect, it } from "vitest";
import { BAC_HOC } from "@/lib/disc/ho-so";
import { engineThat } from "@/lib/disc/engine-that";
import { NAM_MAU, mucCua, traLoi } from "@/lib/goc-gia-dinh/qua/disc-ho-so.mau";
import { chamCongKhai, dienGiaiMotNguoi, luaTuLop, yeuCauKetQuaSchema } from "./cham";

const DANG = ["don-D", "don-S", "pha-DI", "deu"] as const;

function chamLop(bacHoc: string, dang: string, namSinh?: number) {
  const boPH = engineThat.chonBoDe({ vai: "PH", namNay: NAM_MAU })!;
  const boHS = engineThat.chonBoDe({ vai: "HS", bacHoc, ...(namSinh === undefined ? {} : { namSinh }), namNay: NAM_MAU })!;
  const con = namSinh === undefined ? { bacHoc } : { bacHoc, namSinh };
  return chamCongKhai(
    { con, bai: { phuHuynh: { maBoDe: boPH.ma, traLoi: traLoi(boPH.ma, mucCua(dang)) }, hocSinh: { maBoDe: boHS.ma, traLoi: traLoi(boHS.ma, mucCua(dang)) } } },
    engineThat,
    NAM_MAU,
  );
}

describe("[PP-CHAM-01] luaTuLop — lứa theo LỚP", () => {
  it("MN, 1, 2 ⇒ MN (bộ quan sát) · 3–5 ⇒ TH · 6–12 ⇒ THCS; bậc lạ ⇒ null", () => {
    const bang = Object.fromEntries(BAC_HOC.map((b) => [b, luaTuLop(b)]));
    expect(bang).toEqual({ MN: "MN", "1": "MN", "2": "MN", "3": "TH", "4": "TH", "5": "TH", "6": "THCS", "7": "THCS", "8": "THCS", "9": "THCS", "10": "THCS", "11": "THCS", "12": "THCS" });
    for (const x of ["0", "13", "", "mn", "04", "1.5", "tren-12"]) expect(luaTuLop(x), x).toBeNull();
  });
});

describe("[PP-CHAM-02] yêu cầu: namSinh tuỳ chọn, vẫn strict", () => {
  it("không có namSinh hợp lệ; có namSinh (client cũ) vẫn hợp lệ; khoá lạ (họ tên, SĐT…) ⇒ từ chối", () => {
    const bai = { phuHuynh: { maBoDe: "PH", traLoi: { a: 1 } }, hocSinh: { maBoDe: "TH", traLoi: { a: 1 } } };
    expect(yeuCauKetQuaSchema.safeParse({ con: { bacHoc: "4" }, bai }).success).toBe(true);
    expect(yeuCauKetQuaSchema.safeParse({ con: { bacHoc: "4", namSinh: 2016 }, bai }).success).toBe(true);
    expect(yeuCauKetQuaSchema.safeParse({ con: { bacHoc: "4", hoTen: "Bé A" }, bai }).success).toBe(false);
    expect(yeuCauKetQuaSchema.safeParse({ con: { bacHoc: "4" }, bai, soDienThoai: "0905123456" }).success).toBe(false);
    expect(yeuCauKetQuaSchema.safeParse({ con: { namSinh: 2016 }, bai }).success).toBe(false); // vẫn bắt buộc bậc học
  });
  it("không năm sinh: KHÔNG chặn theo khoảng tuổi; có năm sinh sai khoảng vẫn bị từ chối như trước", () => {
    expect(chamLop("4", "don-D").ok).toBe(true);
    expect(chamLop("4", "don-D", NAM_MAU - 1).ok).toBe(false); // 1 tuổi
    expect(chamLop("4", "don-D", NAM_MAU - 30).ok).toBe(false); // 30 tuổi
  });
});

describe("[PP-CHAM-03] 13 lớp × 4 dạng điểm: mọi bài hợp lệ ra kết quả; khác biệt so với đường có năm sinh = CHỈ lớp 6", () => {
  it("không năm sinh ⇒ ok cho mọi lớp/dạng; bộ đề đúng bảng; kết quả của ba/mẹ không đổi", () => {
    for (const bac of BAC_HOC) {
      for (const dang of DANG) {
        const r = chamLop(bac, dang);
        expect(r.ok, `${bac}/${dang}`).toBe(true);
        if (!r.ok) continue;
        expect(r.ketQua.hocSinh.ok, `${bac}/${dang} con`).toBe(true);
        expect(r.ketQua.phuHuynh.ok, `${bac}/${dang} PH`).toBe(true);
      }
    }
  });
  it("so với đường CÓ năm sinh chuẩn: kết quả con giống từng byte ở mọi lớp trừ lớp 6", () => {
    const khac = new Set<string>();
    for (const bac of BAC_HOC) {
      const tuoi = bac === "MN" ? 4 : Number(bac) + 5;
      for (const dang of DANG) {
        const khong = chamLop(bac, dang);
        const co = chamLop(bac, dang, NAM_MAU - tuoi);
        expect(khong.ok && co.ok, `${bac}/${dang}`).toBe(true);
        if (!khong.ok || !co.ok) continue;
        // điểm + bộ đề luôn y hệt
        const dk = khong.ketQua.hocSinh;
        const dc = co.ketQua.hocSinh;
        if (dk.ok && dc.ok) expect(dk.diem).toEqual(dc.diem);
        if (JSON.stringify(khong.ketQua) !== JSON.stringify(co.ketQua)) khac.add(bac);
        expect(JSON.stringify(khong.ketQua.phuHuynh), `${bac}/${dang} PH`).toBe(JSON.stringify(co.ketQua.phuHuynh));
      }
    }
    expect([...khac]).toEqual(["6"]);
  });
  it("lớp 1–2 KHÔNG rơi về lứa TH: chữ báo cáo giống hệt bộ MN có năm sinh (W6 D2)", () => {
    for (const bac of ["1", "2"]) {
      for (const dang of DANG) {
        const khong = chamLop(bac, dang);
        const co = chamLop(bac, dang, NAM_MAU - (Number(bac) + 5));
        expect(JSON.stringify(khong), `${bac}/${dang}`).toBe(JSON.stringify(co));
      }
    }
  });
});

describe("[PP-CHAM-04] dienGiaiMotNguoi buộc khai căn cứ lứa", () => {
  it("bộ QS: lứa tường minh THCS khác lứa TH về chữ; tuổi thật ≥ 12 ⇒ cùng chữ với lứa THCS", () => {
    const kq = { diem: { D: 80, I: 30, S: 40, C: 20 }, maBoDe: "THCS", phienBanBoDe: "v", xepHang: ["D", "S", "I", "C"] as const };
    const th = dienGiaiMotNguoi("HS", kq, "QS", { lua: "TH" });
    const thcs = dienGiaiMotNguoi("HS", kq, "QS", { lua: "THCS" });
    const tuoi13 = dienGiaiMotNguoi("HS", kq, "QS", { tuoi: 13 });
    const tuoi9 = dienGiaiMotNguoi("HS", kq, "QS", { tuoi: 9 });
    expect(JSON.stringify(th)).not.toBe(JSON.stringify(thcs));
    expect(JSON.stringify(tuoi13)).toBe(JSON.stringify(thcs));
    expect(JSON.stringify(tuoi9)).toBe(JSON.stringify(th));
  });
});

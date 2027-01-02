// @vitest-environment jsdom
/** [PP-W1-PHANG] `docKetQuaMay` nhận kết quả CẢ HAI phía giới hạn (`nhom: []`) nhưng vẫn chặt với dữ liệu hỏng. */
import { describe, expect, it } from "vitest";
import { KHOA_KET_QUA_V2, docKetQuaDayDuMay, docKetQuaMay, ghiKetQuaMay } from "./may-v2";
import { ketQuaMau } from "@/lib/goc-gia-dinh/qua/disc-ho-so.mau";
import type { KetQuaTomTat } from "@/lib/disc/ket-qua-cong-khai/kieu";
import { rutTomTat } from "@/lib/disc/ket-qua-cong-khai/tom-tat";

const kho = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
};

/** Dạng máy chủ trả khi CẢ HAI phía phẳng: mỗi phía `ok:false`, `nhom: []`, không ghép đôi. */
function caHaiPhang(): KetQuaTomTat {
  const mau = ketQuaMau("chua-du");
  return rutTomTat({ ...mau, nhom: [], phuHuynh: { ...mau.hocSinh, vai: "PH" } as never, hocSinh: mau.hocSinh, ghepDoi: null });
}

describe("[PP-W1-PHANG] đọc lại kết quả ở kho của tab", () => {
  it("cả hai phía phẳng (nhom rỗng) ⇒ ghi rồi đọc lại ĐƯỢC (trước đây trả null ⇒ mất kết quả khi tải lại)", () => {
    const k = kho();
    const kq = caHaiPhang();
    expect(kq.nhom).toEqual([]);
    expect(kq.phuHuynh.ok || kq.hocSinh.ok).toBe(false);
    expect(ghiKetQuaMay(k, kq)).toBe(true);
    expect(docKetQuaMay(k)).toEqual(kq);
  });

  it("đối chứng: bình thường (4 nhóm) vẫn đọc được", () => {
    const k = kho();
    ghiKetQuaMay(k, rutTomTat(ketQuaMau("don-C")));
    expect(docKetQuaMay(k)).not.toBeNull();
  });

  it("bản đầy đủ đi cùng khoá: ghi rồi đọc lại được; bản ghi cũ chỉ có tóm tắt ⇒ null mà tóm tắt vẫn đọc được; hỏng ⇒ null", () => {
    const k = kho();
    const day = ketQuaMau("don-C");
    ghiKetQuaMay(k, rutTomTat(day), day);
    expect(docKetQuaDayDuMay(k)).toEqual(day);
    ghiKetQuaMay(k, rutTomTat(day));
    expect(docKetQuaDayDuMay(k)).toBeNull();
    expect(docKetQuaMay(k)).not.toBeNull();
    ghiKetQuaMay(k, rutTomTat(day), { ...day, hocSinh: { ok: true } } as never);
    expect(docKetQuaDayDuMay(k)).toBeNull();
  });

  it("KHÔNG nới cho dữ liệu hỏng: nhom rỗng mà còn một phía có điểm ⇒ null; nhom 1–3 phần tử ⇒ null; thiếu ok ⇒ null", () => {
    const k = kho();
    const bat = (kq: unknown) => {
      k.setItem(KHOA_KET_QUA_V2, JSON.stringify({ v: 2, ketQua: kq }));
      return docKetQuaMay(k);
    };
    const tot = rutTomTat(ketQuaMau("don-C"));
    expect(bat({ ...tot, nhom: [] })).toBeNull(); // hai phía đều có điểm nhưng nhom rỗng
    expect(bat({ ...caHaiPhang(), phuHuynh: tot.phuHuynh })).toBeNull(); // ba/mẹ có điểm, nhom rỗng
    expect(bat({ ...caHaiPhang(), nhom: tot.nhom.slice(0, 2) })).toBeNull();
    expect(bat({ ...tot, nhom: tot.nhom.slice(0, 3) })).toBeNull();
    expect(bat({ ...caHaiPhang(), hocSinh: {} })).toBeNull();
    expect(bat("rác")).toBeNull();
  });
});

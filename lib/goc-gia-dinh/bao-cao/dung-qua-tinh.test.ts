/** [GGD-DUNG-T] Phép gom «Mức dùng bộ quà»: đếm theo MÁY, hết cả bộ = mọi món đang mở, quy đối tác theo máy. */
import { describe, expect, it } from "vitest";
import { tinhDungQua, type DongDungQua, type MonCuaBo } from "./dung-qua-tinh";

const mon: MonCuaBo = { disc: [], "suc-khoe": [], "tu-sach": [{ id: "a", ten: "A" }, { id: "b", ten: "B" }] };
const d = (deviceKey: string, giftId: string, level: number, opens = 1, partyId: string | null = null): DongDungQua => ({ deviceKey, giftSet: "tu-sach", giftId, level, opens, partyId });
const bo = (ds: DongDungQua[], m = mon) => tinhDungQua(ds, m).find((x) => x.nguon === "tu-sach")!;

describe("[GGD-DUNG-T]", () => {
  it("một máy mở hai món = MỘT máy; lượt mở cộng đủ; hết cả bộ chỉ khi xem hết mọi món", () => {
    const kq = bo([d("m1", "a", 3, 2), d("m1", "b", 3), d("m2", "a", 3), d("m2", "b", 2), d("m3", "a", 1, 4)]);
    expect(kq.bo).toEqual({ luotMo: 9, mo: 3, dung: 2, xong: 2, caBo: 1 });
    expect(kq.mon).toEqual([
      { id: "a", ten: "A", luotMo: 7, mo: 3, dung: 2, xong: 2 },
      { id: "b", ten: "B", luotMo: 2, mo: 2, dung: 2, xong: 1 },
    ]);
  });
  it("món đã tắt không chặn «hết cả bộ»; bộ không còn món nào ⇒ 0 máy hết bộ, không phải tất cả", () => {
    expect(bo([d("m1", "a", 3)], { ...mon, "tu-sach": [{ id: "a", ten: "A" }] }).bo.caBo).toBe(1);
    expect(bo([d("m1", "a", 3)], { ...mon, "tu-sach": [] }).bo).toMatchObject({ mo: 1, caBo: 0 });
  });
  it("đối tác tính theo máy (một dòng có đối tác là đủ); phần còn lại vào «không qua link aff»; bộ khác không lẫn", () => {
    const kq = bo([d("m1", "a", 1), d("m1", "b", 2, 1, "p1"), d("m2", "a", 1), { ...d("m9", "x", 3), giftSet: "disc" }]);
    expect(kq.doiTac).toEqual([{ partyId: "p1", luotMo: 2, mo: 1, dung: 1, xong: 0, caBo: 0 }]);
    expect(kq.khongAff.mo).toBe(1);
    expect(kq.bo.mo).toBe(2);
  });
});

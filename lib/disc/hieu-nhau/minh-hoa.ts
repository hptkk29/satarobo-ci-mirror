import "server-only";
/**
 * BÁO CÁO MINH HOẠ ở trang giới thiệu: câu trả lời MẪU đi qua đúng động cơ của kết quả thật, nên thứ khách xem trước là thứ họ thật sự nhận được.
 * Tên trung tính (Mẹ, Bé), luôn đứng dưới nhãn «Báo cáo minh họa», không bao giờ được ghi vào tài khoản nào.
 */
import { cauRutGon } from "@/lib/disc/engine-that";
import type { MaBoDe } from "@/lib/disc/so-gia-dinh/kieu";

import { dungCap, dungNguoi } from "./ghep";
import { rutChungCu } from "./khia-canh";
import type { MinhHoaVM } from "./kieu";

/** Mức trả lời theo thứ tự câu của bộ 16 câu. */
const MAU: Readonly<Record<"me" | "be1" | "be2", { boDe: MaBoDe; lop: string | null; muc: readonly number[] }>> = {
  me: { boDe: "PH", lop: null, muc: [5, 1, 3, 2, 5, 4, 2, 1, 2, 4, 5, 3, 3, 3, 3, 5] },
  be1: { boDe: "TH", lop: "4", muc: [1, 3, 2, 2, 1, 2, 3, 3, 3, 1, 1, 1, 2, 1, 2, 1] },
  be2: { boDe: "MN", lop: "mam-non", muc: [5, 1, 2, 2, 5, 2, 2, 1, 2, 5, 5, 5, 1, 5, 2, 5] },
};

function nguoi(id: keyof typeof MAU) {
  const m = MAU[id];
  const cau = [...cauRutGon(m.boDe)];
  const me = id === "me";
  return dungNguoi({ id, ten: me ? "Mẹ" : "Bé", vaiTro: me ? "me" : "con", laTre: !me, tuoi: null, lop: m.lop, boDe: m.boDe, chungCu: rutChungCu(m.boDe, Object.fromEntries(cau.map((c, i) => [c, m.muc[i]!]))) });
}

export function minhHoaDisc(): MinhHoaVM[] {
  const me = nguoi("me");
  return [
    { ma: "be1", nhan: "Hồ sơ mẫu 1", cap: dungCap(me, nguoi("be1")) },
    { ma: "be2", nhan: "Hồ sơ mẫu 2", cap: dungCap(me, nguoi("be2")) },
  ];
}

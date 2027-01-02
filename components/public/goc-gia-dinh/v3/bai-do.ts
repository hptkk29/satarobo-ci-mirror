/**
 * «Máy này còn bài đang làm dở của công cụ nào không» — CHỈ trả có / không, không đưa câu trả lời, tuổi hay số đo ra ngoài. Đọc đúng nơi từng công cụ
 * đang giữ nháp:
 *  · DISC: nháp v4 trong tab, hạn 2 giờ (`docNhapPP`), và CHƯA có kết quả. Nháp không bị xoá khi xem kết quả; làm lại hoặc sửa câu trả lời thì kết quả bị xoá;
 *  · Sức khỏe: bài của công cụ nhỏ, trong tab hoặc bản giữ 30 ngày do phụ huynh tự tích (`docBai`); «dở» = đã trả lời ít nhất một câu mà chưa xem kết quả (dấu `xong` của bài, hoặc dấu `dang-mo`);
 *  · Tủ sách: tiến độ trò chơi Robot trên trình duyệt này, chưa qua hết màn.
 * Không import `luu-cong-cu.ts` / `tro-choi-robot.tsx`: chúng kéo cả động cơ sức khỏe và bàn chơi vào gói JS của trang tổng.
 */
import { khoMacDinh } from "@/components/disc/ban-nhap";
import { docKetQuaMay } from "@/components/disc/may-v2";
import { docNhapPP } from "@/components/public/disc/v2/may-pp";
import { docBai, KHOA_CONG_CU } from "@/components/public/suc-khoe/kho-bai-do";
import type { NguonQua } from "@/lib/goc-gia-dinh/hop-dong";
import { MAN_CHOI } from "@/lib/goc-gia-dinh/tro-choi/man";

/** Trùng `KHOA_TIEN_DO_CONG_KHAI` của Kho khám phá (test canh). */
export const KHOA_TRO_CHOI = "sr-tro-choi-robot";
/** Trùng `KHOA_DANG_MO` của `suc-khoe/v2/dang-mo.ts`, tệp đó kéo cả danh mục công cụ (test canh). */
export const KHOA_VUA_XEM = "sata.suc-khoe.dang-mo.v1";

function coTraLoiSucKhoe(): boolean {
  const o = JSON.parse(docBai(KHOA_CONG_CU) ?? "null") as { v?: unknown; cc?: Record<string, { tl?: object; xong?: unknown } | null> } | null;
  const vuaXem = (JSON.parse(window.sessionStorage.getItem(KHOA_VUA_XEM) ?? "null") as { kq?: unknown } | null)?.kq;
  return o?.v === 1 && Object.entries(o.cc ?? {}).some(([ma, b]) => ma !== vuaXem && b?.xong !== true && Object.keys(b?.tl ?? {}).length > 0);
}

function dangChoiDo(): boolean {
  const o = JSON.parse(window.localStorage.getItem(KHOA_TRO_CHOI) ?? "null") as { xong?: unknown; dang?: unknown } | null;
  if (!o || !Array.isArray(o.xong)) return false;
  const xong = o.xong as unknown[];
  const conMan = MAN_CHOI.some((m) => !xong.includes(m.so));
  return conMan && (xong.length > 0 || (typeof o.dang === "number" && o.dang > 1));
}

/** Kho bị chặn, dữ liệu hỏng ⇒ `false`: thà không nói còn hơn nói sai. */
export function coBaiDo(nguon: NguonQua, now: number = Date.now()): boolean {
  try {
    if (nguon === "disc") return docNhapPP(khoMacDinh(), now) !== null && docKetQuaMay(khoMacDinh()) === null;
    return nguon === "suc-khoe" ? coTraLoiSucKhoe() : dangChoiDo();
  } catch {
    return false;
  }
}

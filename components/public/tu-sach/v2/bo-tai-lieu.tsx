"use client";
/**
 * P0-05 (Owner 02/12): khối «Bộ tài liệu cho con lớp …» ở màn chi tiết sách — giới thiệu (XEM TRƯỚC) bộ quà THẬT của Tủ sách (`boQua.mon`, đã trừ món quản trị tắt).
 * Hotfix chuyển đổi (Owner 02/12 lần 3): lối NHẬN (CTA + phiếu) nằm ở KHUNG ĐẦU màn chi tiết (`#tsv-nhan-tai-lieu`, xem `chi-tiet.tsx`), không còn ở cuối màn
 * và không còn nút nhận trong khối này. KHÔNG import nội dung quà (đề, lời giải, hoạt động) vào đây: nội dung đó chỉ mở sau khi nhận quà.
 *
 * Dữ liệu quà chia theo NHÓM TUỔI (6–7 · 8–9 · 10–12), không theo lớp ⇒ lớp 1–7 quy về nhóm tuổi tương ứng; lớp 8–12 KHÔNG ghi «dành cho lớp …».
 * Số câu mỗi nhóm (`CAU_MOI_NHOM`) được `bo-tai-lieu.test.tsx` đếm lại từ dữ liệu.
 */
import type { BoQua } from "@/lib/goc-gia-dinh/hop-dong";

export const ID_KHOI_NHAN_TAI_LIEU = "tsv-nhan-tai-lieu";

/** Nhóm tuổi của bộ «30 thử thách tư duy» hợp với một lớp; `null` = bộ quà không soạn riêng cho lớp này. Thuần. */
export function nhomTuoiCuaLop(lop: number): "6–7" | "8–9" | "10–12" | null {
  if (lop >= 1 && lop <= 2) return "6–7";
  if (lop >= 3 && lop <= 4) return "8–9";
  if (lop >= 5 && lop <= 7) return "10–12";
  return null;
}

/**
 * Nhãn MỘT chỗ cho mọi nút / chữ «nhận bộ tài liệu» của Tủ sách (CTA ở khung đầu, nút nhận theo phiên, dòng «đã ghi nhận»). Thuần.
 * Hotfix 02/12 (Owner): CTA chính «Nhận bộ tài liệu lớp [X]» — NHƯNG chỉ ghi «lớp X» khi bộ thật có phần cho lớp đó: lớp 1–7 VÀ món «30 thử thách»
 * còn bật. Lớp 8–12, ebook (không có lớp) hoặc quản trị tắt «30 thử thách» ⇒ biến thể trung thực: gọi đúng tên bộ quà đang có, KHÔNG nói «lớp».
 * Lớp chỉ dùng để HIỂN THỊ ở đây, không đi vào bất kỳ yêu cầu nào lên máy chủ.
 */
export function nhanNhanTaiLieu(boQua: Pick<BoQua, "ten" | "mon">, lop?: number): string {
  const coThuThach = boQua.mon.some((m) => m.id === "30-thu-thach");
  if (lop !== undefined && coThuThach && nhomTuoiCuaLop(lop) !== null) return `Nhận bộ tài liệu lớp ${lop}`;
  return `Nhận bộ tài liệu «${boQua.ten}»`;
}

/** Số thử thách mỗi nhóm tuổi trong món «30 thử thách tư duy». */
export const CAU_MOI_NHOM = 10;

/** Cuộn tới khối nhận quà dùng chung và đặt tiêu điểm (người dùng bàn phím / trình đọc màn hình không bị bỏ lại ở nút vừa bấm). */
export function denKhoiNhanTaiLieu() {
  const el = document.getElementById(ID_KHOI_NHAN_TAI_LIEU);
  if (!el) return;
  el.scrollIntoView?.({ behavior: "smooth", block: "start" });
  el.focus({ preventScroll: true });
}

export function BoTaiLieu({ boQua, lop }: { boQua: BoQua; /** SGK: lớp của cuốn đang xem. Ebook (cho ba mẹ): không có. */ lop?: number }) {
  // Chỉ nói về món ĐANG BẬT: quản trị tắt «30 thử thách» thì không còn câu «nhóm … tuổi» và không ghi «cho con lớp …».
  const coThuThach = boQua.mon.some((m) => m.id === "30-thu-thach");
  const nhom = lop === undefined || !coThuThach ? null : nhomTuoiCuaLop(lop);
  const lopNgoaiBo = lop !== undefined && nhomTuoiCuaLop(lop) === null;
  const tieuDe = nhom ? `Bộ tài liệu cho con lớp ${lop}` : lopNgoaiBo ? "Bộ tài liệu cho các em nhỏ trong nhà" : "Bộ tài liệu cho con, đi kèm Tủ sách";
  return (
    <section className="tsv-btl" aria-labelledby="tsv-btl-h">
      <img src="/portal/sticker/doc-sach.webp" alt="" width={72} height={72} />
      <div className="tsv-btl-than">
        <p className="tsv-nhan">Quà tặng của Sata Robo · {boQua.ten}</p>
        <h2 id="tsv-btl-h">{tieuDe}</h2>
        <p className="tsv-btl-dan">
          {lopNgoaiBo
            ? `Bộ «${boQua.ten}» hiện được soạn cho trẻ 6–12 tuổi (khoảng lớp 1–7), chưa có phần riêng cho lớp ${lop}. Nếu nhà có em nhỏ, ba mẹ nhận để cả nhà cùng làm.`
            : `Đọc sách xong, con có thêm bộ «${boQua.ten}» (${boQua.mon.length} món bên dưới) để làm cùng ba mẹ ở nhà.${nhom ? ` Với lớp ${lop}, phần thử thách tư duy dùng nhóm ${nhom} tuổi.` : ""}`}
        </p>
        <ul className="tsv-btl-ds">
          {boQua.mon.map((m) => (
            <li key={m.id}>
              <b>{m.ten}</b>
              <span className="tsv-btl-quy">
                {m.quyMo}
                {m.id === "30-thu-thach" && nhom ? ` · lớp ${lop} làm ${CAU_MOI_NHOM} câu nhóm ${nhom} tuổi` : ""}
              </span>
              <span className="tsv-btl-mo">{m.moTa}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

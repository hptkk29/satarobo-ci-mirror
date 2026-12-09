"use client";

/**
 * Màn «lộ diện Robot» (Figma 227:246414 · 227:255933): bước TRÌNH BÀY giữa câu cuối và màn kết quả.
 *
 * KHÔNG bắt chờ, KHÔNG bắt bấm (chỉ đạo Owner 30/11): kết quả đã chấm xong trước khi màn mở; màn tự qua sau `MO_MAN_MS`, bấm nút
 * nào cũng qua ngay, và máy chọn giảm chuyển động thì không dựng màn này (`boQuaMoMan`).
 *
 * Đi đúng luật chữ theo điểm (`lib/disc/chu-theo-diem.ts`): tên Robot = `neuTen` (một hoặc nhiều), không có tên nào thì KHÔNG có màn này.
 * Không thêm nhận định nào: chỉ tên Robot, dòng tiêu đề của chính màn kết quả, cảnh báo độ tin cậy và hai câu rào sẵn có.
 */
import { useEffect, useRef } from "react";
import { ArrowRight } from "lucide-react";
import { ORobot } from "@/components/public/goc-gia-dinh/v2/o-robot";
import type { KetQuaTomTat } from "@/lib/disc/ket-qua-cong-khai/kieu";
import { CAU_KHONG_CHAN_DOAN } from "./ket-qua";

/** Màn tự qua sau ngần này (trần 1,2 giây). */
export const MO_MAN_MS = 1200;

/** Người dùng chọn giảm chuyển động ⇒ vào thẳng kết quả. */
export const boQuaMoMan = (): boolean => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;

/** Chỉ mở màn khi lượt này gọi được tên ít nhất một Robot cho con. */
export function coMoMan(kq: KetQuaTomTat): boolean {
  return kq.hocSinh.ok && kq.hocSinh.neuTen.length > 0;
}

export function MoManRobot({ ketQua, onXem }: { ketQua: KetQuaTomTat; onXem: () => void }) {
  const tieuDe = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    tieuDe.current?.focus({ preventScroll: true });
  }, []);
  // Giữ hàm mới nhất trong ref: nơi gọi dựng lại không được làm đồng hồ chạy lại từ đầu.
  const xem = useRef(onXem);
  useEffect(() => {
    xem.current = onXem;
  }, [onXem]);
  useEffect(() => {
    const hen = setTimeout(() => xem.current(), MO_MAN_MS);
    return () => clearTimeout(hen);
  }, []);
  const con = ketQua.hocSinh;
  if (!con.ok) return null;
  // HF4 02/12: bản TÓM TẮT mang sẵn quyết định của máy chủ (`docTheoDiem`): Robot được nêu + tiêu đề.
  const cd = { neuTen: con.neuTen, tieuDe: con.tieuDe };
  const mot = cd.neuTen.length === 1;
  return (
    <section className={`dv2-lo r${cd.neuTen[0]?.ma ?? ""}`} aria-labelledby="dv2-lo-td" data-testid="disc-v2-mo-man">
      <div className="dv2-lo-dau">
        <p className="g2-body-sb">Kết quả của con</p>
        <button type="button" className="g2-lk" onClick={onXem} data-testid="disc-v2-bo-qua-mo-man">
          Bỏ qua hiệu ứng
        </button>
      </div>
      <div className="dv2-lo-than">
        <div className={`dv2-lo-anh${mot ? "" : " nhieu"}`}>
          {cd.neuTen.map((n) => (
            <ORobot key={n.ma} nhom={n.ma} co={mot ? "L" : "M"} ten={n.nhanVat} />
          ))}
        </div>
        <div className="dv2-lo-chu">
          <p className="g2-title-l dv2-lo-mat">Robot tính cách của con là</p>
          <h1 id="dv2-lo-td" ref={tieuDe} tabIndex={-1} className={`${mot ? "g2-hero" : "g2-d2"} dv2-hoa`}>
            {cd.neuTen.map((n) => n.nhanVat).join(" + ")}
          </h1>
          <p className="g2-lead">{cd.tieuDe}</p>
          {con.canhBao.length ? (
            <p className="g2-bao g2-bao--tin" role="note">
              {con.canhBao.join(" ")}
            </p>
          ) : null}
          <button type="button" className="g2-nut g2-nut--muc g2-nut--lon dv2-lo-nut" onClick={onXem}>
            Xem kết quả của con
            <ArrowRight aria-hidden="true" size={18} />
          </button>
        </div>
      </div>
      <p className="g2-caption dv2-lo-rao">
        {con.cauRao} {CAU_KHONG_CHAN_DOAN}
      </p>
    </section>
  );
}

/**
 * SR/Gift Item (Figma 207:131182): bìa trên sân khấu màu theo bộ → tên → công dụng → định dạng → «Mở ngay» (+ «Tải xuống»).
 * Không viền thẻ. Thành phần KHÔNG tự bịa trạng thái: chỉ truyền `tai` khi món có tệp tải thật; `dang-tai` / `da-tai` chỉ dùng khi nơi gọi
 * đo được tiến trình thật (hiện chưa món nào có).
 */
import type { ReactNode } from "react";
import Link from "next/link";
import { Check, Download, Info } from "lucide-react";
import type { NguonQua } from "@/lib/goc-gia-dinh/hop-dong";
import { LOP_GGD2 } from "./phong";
import "@/app/(public)/pub-design/ggd2-khoi.css";

export type TrangThaiMonQua =
  | { kieu: "san-sang" }
  | { kieu: "dang-tai"; phanTram: number; onHuy: () => void }
  | { kieu: "da-tai" }
  | { kieu: "khong-kha-dung"; lyDo: string };

export type TaiMonQua = { href: string; tenTep?: string; onClick?: () => void; nhan?: string };

export function MonQuaV2({ bo, ten, congDung, dinhDang, bia, href, nhanMo = "Mở ngay", tai, trangThai = { kieu: "san-sang" }, capTieuDe: Cap = "h3", nhanTren, className = "" }: {
  bo: NguonQua;
  ten: string;
  congDung?: ReactNode;
  /** Dòng định dạng, vd «Xem và in · 12 trang». */
  dinhDang: ReactNode;
  /** Nội dung bìa (ảnh xem trước thật `alt=""`, khung xem trước, hoặc `BiaChu`). Chỉ để nhìn. */
  bia: ReactNode;
  href: string;
  nhanMo?: string;
  tai?: TaiMonQua;
  trangThai?: TrangThaiMonQua;
  capTieuDe?: "h2" | "h3" | "h4";
  /** Dòng nhãn nhỏ ngay trên tên (vd «Bắt đầu từ đây»). */
  nhanTren?: string;
  className?: string;
}) {
  const tat = trangThai.kieu === "khong-kha-dung";
  return (
    <article className={`${LOP_GGD2} g2-mon g2-mon--${bo}${tat ? " g2-mon--tat" : ""} ${className}`}>
      <div className="g2-mon-san">
        {/* Phần trang trí trong bìa tự ẩn với trình đọc màn hình (nút «Thử lại» của hình xem trước thì KHÔNG được ẩn). */}
        <div className="g2-mon-bia">{bia}</div>
        {/* Bấm bìa cũng mở; bàn phím và trình đọc màn hình dùng nút bên dưới nên không lặp lối vào. */}
        {tat ? null : <Link className="g2-mon-phu" href={href} prefetch={false} tabIndex={-1} aria-hidden="true" />}
      </div>
      <div className="g2-mon-chu">
        {nhanTren ? <p className="g2-small-sb g2-mon-nhan-tren">{nhanTren}</p> : null}
        <Cap className="g2-title g2-mon-ten">{ten}</Cap>
        {congDung ? <div className="g2-small g2-mon-cong">{congDung}</div> : null}
        <p className="g2-caption g2-mon-dang">{dinhDang}</p>
      </div>
      {trangThai.kieu === "dang-tai" ? (
        <div className="g2-mon-tai-tien">
          <div className="g2-mon-tai-hang g2-small-sb">
            <span role="status">Đang tải xuống… {Math.round(trangThai.phanTram)}%</span>
            <button type="button" className="g2-lk" onClick={trangThai.onHuy}>
              Huỷ
            </button>
          </div>
          <div className="g2-tiendo-ranh" role="progressbar" aria-label={`Tải ${ten}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(trangThai.phanTram)}>
            <span style={{ width: `${Math.min(Math.max(trangThai.phanTram, 0), 100)}%` }} />
          </div>
        </div>
      ) : trangThai.kieu === "khong-kha-dung" ? (
        <>
          <p className="g2-goi-y g2-mon-ly-do">
            <Info size={14} aria-hidden="true" /> {trangThai.lyDo}
          </p>
          <div className="g2-mon-hanh">
            <button type="button" className="g2-nut g2-nut--muc" disabled>
              {nhanMo}
            </button>
          </div>
        </>
      ) : (
        <div className="g2-mon-hanh">
          <Link className="g2-nut g2-nut--muc" href={href} prefetch={false} aria-label={`${nhanMo}: ${ten}`}>
            {nhanMo}
          </Link>
          {trangThai.kieu === "da-tai" ? (
            <span className="g2-small-sb g2-mon-da" role="status">
              <Check size={16} aria-hidden="true" /> Đã tải về máy
            </span>
          ) : tai ? (
            <a className="g2-lk g2-mon-lk-tai" href={tai.href} download={tai.tenTep ?? true} onClick={tai.onClick} aria-label={`${tai.nhan ?? "Tải xuống"}: ${ten}`}>
              <Download size={18} aria-hidden="true" /> {tai.nhan ?? "Tải xuống"}
            </a>
          ) : null}
        </div>
      )}
    </article>
  );
}

/** Bìa chữ theo thiết kế (khi món không có ảnh xem trước): dòng bộ quà + tên món + hình tuỳ chọn. */
export function BiaChu({ bo, dau, ten, hinh }: { bo: NguonQua; dau: string; ten: string; hinh?: string }) {
  return (
    <span className={`g2-bia g2-bia--${bo}`} aria-hidden="true">
      <span className="g2-caption g2-bia-dau">{dau}</span>
      <span className="g2-h3 g2-bia-ten">{ten}</span>
      {hinh ? <img src={hinh} alt="" loading="lazy" /> : null}
    </span>
  );
}

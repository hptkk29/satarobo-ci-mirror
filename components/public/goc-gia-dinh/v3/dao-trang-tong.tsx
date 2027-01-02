"use client";
/**
 * Các đảo nhỏ của trang tổng `/goc-gia-dinh`, đều chỉ ĐỌC máy này. Máy chủ và lượt hydrate đầu luôn vẽ bản mặc định nên không lệch hydrate.
 */
import { useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useMocAnLoiMoi } from "@/components/public/suc-khoe/an-loi-moi";
import { useUrlCongPhuHuynh } from "../nut-kham-pha-qua";
import { DUONG_KHO_QUA } from "@/lib/portal/kho-qua/hop-dong";
import type { NguonQua } from "@/lib/goc-gia-dinh/hop-dong";
import { coBaiDo } from "./bai-do";

function dangKy(f: () => void): () => void {
  window.addEventListener("pageshow", f);
  document.addEventListener("visibilitychange", f);
  return () => {
    window.removeEventListener("pageshow", f);
    document.removeEventListener("visibilitychange", f);
  };
}

/** Nút vào trải nghiệm. Máy còn bài dở ⇒ «Làm tiếp» và một dòng giải thích. `data-ggd-the` = chỗ gắn đo lường. */
export function NutBatDau({ nguon, ten, href, phu = false }: { nguon: NguonQua; ten: string; href: string; /** Bộ đã nhận quà: nút chính là «Mở lại quà». Không nói «Làm lại»: nhận quà chưa chắc đã làm bài. */ phu?: boolean }) {
  // Thẻ Tủ sách dẫn vào sách, không vào trò chơi ⇒ màn Robot chơi dở không đổi nhãn nút này.
  const dangDo = useSyncExternalStore(dangKy, () => nguon !== "tu-sach" && coBaiDo(nguon), () => false);
  const nhan = dangDo ? "Làm tiếp" : phu ? "Vào trải nghiệm" : "Bắt đầu";
  return (
    <>
      <Link href={href} className={`pub-nut pub-nut--lon ${phu ? "pub-nut--phu" : "pub-nut--chinh"}`} data-ggd-the={nguon} aria-label={`${nhan}: ${ten}`}>
        <span>{nhan}</span>
        {phu ? null : <ArrowRight className="pub-nut-icon" size={18} aria-hidden="true" />}
      </Link>
      {dangDo ? <p className="tq3-dang-do pub-t-small-sb">Đang làm dở, phần đã làm vẫn còn trên máy này.</p> : null}
    </>
  );
}

/**
 * OD-06: máy còn mốc «ẩn lời mời 24 giờ» (Sức khỏe vừa hiện cảnh báo) ⇒ trang tổng không mời quà, chỉ còn các trải nghiệm và quà ĐÃ nhận.
 * Cùng phép đọc với `CongMocLoiMoi` (`hien-som`); khác ở chỗ có bản thay thế thay vì gỡ trắng.
 */
export function DoiTheoMoc({ moi, thay }: { moi: ReactNode; thay: ReactNode }) {
  return <>{useMocAnLoiMoi() === true ? thay : moi}</>;
}

/** Bộ chỉ có trong tài khoản (máy này không có thẻ ⇒ trang quà công khai không mở được): phụ huynh ĐANG đăng nhập vào thẳng kho quà; host chưa đo ⇒ đường cùng host. */
export function MoTrongTaiKhoan({ nhan, ten }: { nhan: string; ten?: string }) {
  const url = useUrlCongPhuHuynh("/qua-tang") ?? DUONG_KHO_QUA;
  return (
    <a className="pub-nut pub-nut--chinh pub-nut--lon" href={url} aria-label={ten ? `${nhan}: ${ten}` : undefined} data-testid="tq3-mo-tai-khoan">
      {nhan}
    </a>
  );
}

/** Lối vào kho quà trong Cổng phụ huynh. Host không có cổng đã đo ⇒ không vẽ (không dựng liên kết giả). */
export function LoiVaoKhoQua({ nhan, className }: { nhan: string; className: string }) {
  const url = useUrlCongPhuHuynh("/qua-tang");
  return url ? (
    <a className={className} href={url} data-testid="tq3-kho-qua">
      {nhan}
    </a>
  ) : null;
}

"use client";
/**
 * ĐIỂM CHẠM ở màn đầu Tủ sách (WOW01): bàn chơi thật + Robot chính thức + MỘT nút vào chơi, và một dòng cho biết trong Kho khám phá còn gì
 * (W2-14: có bộ quà thì nói có — đây là lối vào, không phải phiếu; lời mời đầy đủ vẫn nằm sau phần chơi).
 * Nằm DƯỚI ô tìm để tìm sách vẫn nhanh; đang gõ từ khoá thì `KhoTimSach` ẩn nó đi.
 */
import { useEffect, useState } from "react";
import { BanXemTruoc } from "@/components/public/goc-gia-dinh/tro-choi/ban-xem-truoc";
import { docTienDo } from "@/components/public/goc-gia-dinh/tro-choi/tro-choi-robot";
import type { BoQua } from "@/lib/goc-gia-dinh/hop-dong";
import { MAN_CHOI } from "@/lib/goc-gia-dinh/tro-choi/man";
import { KHOA_TIEN_DO_CONG_KHAI } from "./kho-kham-pha";

const MuiTen = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);

export function LoiVaoChoiThu({
  boQua,
  dangHien,
  onChoi,
  onKhamPha,
}: {
  boQua: BoQua | null;
  /** Khu «Tìm sách» đang hiện ⇒ đọc lại tiến độ (người chơi vừa quay về từ trò chơi). */
  dangHien: boolean;
  onChoi: () => void;
  onKhamPha: () => void;
}) {
  const [so, setSo] = useState(1);
  useEffect(() => {
    if (!dangHien) return;
    const dang = docTienDo(KHOA_TIEN_DO_CONG_KHAI)?.dang ?? 0;
    setSo(MAN_CHOI.some((m) => m.so === dang) ? dang : 1);
  }, [dangHien]);

  const man = MAN_CHOI.find((m) => m.so === so) ?? MAN_CHOI[0]!;
  const soMon = boQua ? boQua.mon.filter((m) => m.bat).length : 0;

  return (
    <section className="tsv-moi-choi" aria-labelledby="tsv-moi-choi-td" data-testid="tsv-moi-choi">
      <div className="tsv-moi-than">
        {/* Chạm vào bàn cũng là vào chơi (người ta chạm vào hình). Chỉ là tiện cho ngón tay / chuột: bàn phím và trình đọc màn hình dùng NÚT. */}
        <div className="tsv-moi-ban" onClick={onChoi}>
          <BanXemTruoc man={man} />
        </div>
        <div className="tsv-moi-chu">
          <h2 id="tsv-moi-choi-td">Đưa Robot về trạm năng lượng</h2>
          <p>Con xếp khối lệnh, bấm Chạy, xem Robot đi từng bước.</p>
        </div>
        <button type="button" className="btn btn-acc tsv-choi-nut" onClick={onChoi}>
          {man.so > 1 ? `Chơi tiếp màn ${man.so}` : "Chơi màn 1 ngay"}
          <MuiTen />
        </button>
      </div>
      <button type="button" className="tsv-moi-them" onClick={onKhamPha}>
        <span>
          Kho khám phá: {MAN_CHOI.length} màn Robot, câu đố
          {boQua && soMon > 0 ? (
            <>
              {" "}
              và bộ quà <b>«{boQua.ten}»</b> ({soMon} món) cho bé
            </>
          ) : null}
        </span>
        <MuiTen />
      </button>
    </section>
  );
}

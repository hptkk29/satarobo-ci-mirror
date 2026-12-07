"use client";
/**
 * KHỐI TRÒ CHƠI NỔI BẬT ở màn đầu Tủ sách (Figma «Trò chơi nổi bật» 229:113227; WOW01): bàn chơi thật + Robot chính thức + nút vào chơi, và một dòng
 * cho biết trong Kho khám phá còn gì (W2-14: có bộ quà thì nói có — đây là lối vào, không phải phiếu; lời mời đầy đủ vẫn nằm sau phần chơi).
 */
import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import { BanXemTruoc } from "@/components/public/goc-gia-dinh/tro-choi/ban-xem-truoc";
import { docTienDo } from "@/components/public/goc-gia-dinh/tro-choi/tro-choi-robot";
import { AN_LOI_HUA_QUA } from "@/lib/goc-gia-dinh/an-loi-hua-qua";
import type { BoQua } from "@/lib/goc-gia-dinh/hop-dong";
import { MAN_CHOI } from "@/lib/goc-gia-dinh/tro-choi/man";
import type { ManChoi } from "@/lib/goc-gia-dinh/tro-choi/engine";
import { KHOA_TIEN_DO_CONG_KHAI } from "./kho-kham-pha";

/** Màn mà người chơi đang đứng (màn 1 nếu chưa chơi / máy không nhớ). Đọc lại mỗi khi đổi sang «màn» khác của trang. */
export function useManDangChoi(dangXem: string): ManChoi {
  const [so, setSo] = useState(1);
  useEffect(() => {
    const dang = docTienDo(KHOA_TIEN_DO_CONG_KHAI)?.dang ?? 0;
    setSo(MAN_CHOI.some((m) => m.so === dang) ? dang : 1);
  }, [dangXem]);
  return MAN_CHOI.find((m) => m.so === so) ?? MAN_CHOI[0]!;
}

export function LoiVaoChoiThu({
  man,
  boQua,
  onChoi,
  onKhamPha,
}: {
  man: ManChoi;
  boQua: BoQua | null;
  onChoi: () => void;
  onKhamPha: () => void;
}) {
  const soMon = boQua && !AN_LOI_HUA_QUA ? boQua.mon.filter((m) => m.bat).length : 0;

  return (
    <section className="tsv-moi-choi" aria-labelledby="tsv-moi-choi-td" data-testid="tsv-moi-choi">
      <div className="tsv-hop tsv-moi-than">
        <div className="tsv-moi-chu">
          <p className="tsv-moi-nhan">Trò chơi · {MAN_CHOI.length} màn</p>
          <h2 id="tsv-moi-choi-td">
            Đưa Robot về <span>trạm năng lượng</span>
          </h2>
          <p>Con xếp khối lệnh thành một chương trình, bấm Chạy và xem Robot đi từng bước. Sai thì sửa lệnh, thử lại.</p>
          <div className="tsv-moi-nut">
            <button type="button" className="tsv-nut-cam" onClick={onChoi}>
              {man.so > 1 ? `Chơi tiếp màn ${man.so}` : "Chơi thử ngay"}
              <ArrowRight size={18} aria-hidden="true" />
            </button>
            <button type="button" className="tsv-nut-vien tsv-nut-sang" onClick={onKhamPha}>
              Xem cả Kho khám phá
            </button>
          </div>
          {boQua && soMon > 0 ? (
            <p className="tsv-moi-qua">
              Trong Kho khám phá còn có bộ quà <b>«{boQua.ten}»</b> ({soMon} món) cho con.
            </p>
          ) : null}
        </div>
        {/* Chạm vào bàn cũng là vào chơi (người ta chạm vào hình). Chỉ là tiện cho ngón tay / chuột: bàn phím và trình đọc màn hình dùng NÚT. */}
        <div className="tsv-moi-ban" onClick={onChoi}>
          <BanXemTruoc man={man} />
        </div>
      </div>
    </section>
  );
}

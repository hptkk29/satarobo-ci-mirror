"use client";
/** «Kho khám phá SataRobo»: game chơi ngay + vài thử thách ngắn, rồi MỚI tới lời mời nhận quà (không chặn chơi tiếp). */
import { useState } from "react";
import { TroChoiRobot } from "@/components/public/goc-gia-dinh/tro-choi/tro-choi-robot";
import { KhoiNhanQua } from "@/components/public/goc-gia-dinh/khoi-nhan-qua";
import type { BoQua } from "@/lib/goc-gia-dinh/hop-dong";
import { MAN_CHOI } from "@/lib/goc-gia-dinh/tro-choi/man";
import { CAU_DO_MAU, type CauDoMau } from "@/lib/goc-gia-dinh/tro-choi/cau-do-mau";

function CauDo({ c }: { c: CauDoMau }) {
  const [chon, setChon] = useState<number | null>(null);
  const dung = chon === c.dung;
  return (
    <li className="tsv-cau">
      <p className="tsv-cau-nhom">{c.nhom}</p>
      <p className="tsv-cau-de">{c.de}</p>
      <div className="tsv-cau-chon" role="group" aria-label={`Chọn đáp án: ${c.nhom}`}>
        {c.luaChon.map((l, i) => (
          <button
            key={l}
            type="button"
            aria-pressed={chon === i}
            className={chon === null ? "" : i === chon ? (dung ? "dung" : "sai") : ""}
            onClick={() => setChon(i)}
          >
            {l}
          </button>
        ))}
      </div>
      <div role="status" aria-live="polite">
        {chon === null ? null : dung ? (
          <p className="tsv-cau-giai">
            <b>Đúng rồi.</b> {c.giaiThich}
          </p>
        ) : (
          <details className="tsv-cau-giai">
            <summary>Chưa đúng, con thử chọn lại. Hoặc mở lời giải</summary>
            <p>{c.giaiThich}</p>
          </details>
        )}
      </div>
    </li>
  );
}

/** Khoá nhớ tiến độ 12 màn công khai (thẻ mời chơi ở màn đầu đọc cùng khoá). */
export const KHOA_TIEN_DO_CONG_KHAI = "sr-tro-choi-robot";

export function KhoKhamPha({ boQua }: { boQua: BoQua | null }) {
  return (
    <>
      <section className="tsv-khoi" aria-labelledby="tsv-game">
        <h2 id="tsv-game" tabIndex={-1}>
          Đưa Robot về trạm năng lượng
        </h2>
        <p className="tsv-mota">
          {MAN_CHOI.length} màn từ dễ đến khó. Con xếp khối lệnh rồi bấm Chạy để xem Robot đi từng bước. Chơi ngay, không cần đăng nhập; máy này nhớ màn con đã qua.
        </p>
        <TroChoiRobot man={MAN_CHOI} khoaTienDo={KHOA_TIEN_DO_CONG_KHAI} />
      </section>

      <section className="tsv-khoi" aria-labelledby="tsv-cau-do">
        <h2 id="tsv-cau-do">Thử thách ngắn</h2>
        <p className="tsv-mota">Mỗi câu một hai phút, có lời giải. Ba mẹ hỏi con «Vì sao con chọn vậy?» trước khi xem đáp án.</p>
        <ol className="tsv-cau-ds">
          {CAU_DO_MAU.map((c) => (
            <CauDo key={c.id} c={c} />
          ))}
        </ol>
      </section>

      {boQua ? <KhoiNhanQua boQua={boQua} nguCanh="sau-tro-choi" /> : null}
    </>
  );
}

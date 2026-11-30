"use client";

/**
 * Làm bài V2 — một câu một màn, chạm đáp án là TỰ CHUYỂN (trễ ngắn để thấy lựa chọn). Giữ đủ câu, thang, thứ tự của bộ đề.
 *
 * Mức trả lời là NÚT (`aria-pressed`) chứ không phải radio: với radio, phím mũi tên đổi lựa chọn ⇒ tự chuyển ngoài ý muốn người dùng bàn phím,
 * và chạm lại ô đã chọn không phát sự kiện. Câu cuối KHÔNG tự nộp. Không hiện nhóm đang hình thành.
 */
import { useEffect, useRef } from "react";
import type { BoDeChoKhach } from "@/lib/disc/engine";
import { PubAnh } from "@/components/public/pub-design/pub-anh";
import { ANH_RO } from "./robot";

/** ≤ 300ms. */
export const TRE_TU_CHUYEN_MS = 240;

export function LamBaiV2({
  phan,
  boDe,
  traLoi,
  cau,
  truoc,
  tong,
  onTraLoi,
  onCau,
  onXongPhan,
  onLui,
  dangCham = false,
}: {
  phan: "PH" | "HS";
  boDe: BoDeChoKhach;
  traLoi: Readonly<Record<string, number>>;
  cau: number;
  /** Số câu của các phần đã đứng trước (để đánh số liên tục «câu x/tổng»). */
  truoc: number;
  tong: number;
  onTraLoi: (id: string, gia: number) => void;
  onCau: (i: number) => void;
  onXongPhan: () => void;
  /** Bấm «Quay lại» ở câu đầu của phần. */
  onLui: () => void;
  dangCham?: boolean;
}) {
  const soCau = boDe.cauHoi.length;
  const viTri = Math.min(Math.max(cau, 0), soCau - 1);
  const c = boDe.cauHoi[viTri]!;
  const daChon = traLoi[c.id];
  const laCauCuoi = viTri === soCau - 1;
  const thieu = boDe.cauHoi.findIndex((q) => traLoi[q.id] === undefined);
  const hen = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tieuDe = useRef<HTMLHeadingElement>(null);
  const lanDau = useRef(true);

  const huyHen = () => {
    if (hen.current) clearTimeout(hen.current);
    hen.current = null;
  };
  useEffect(() => huyHen, [viTri, phan]);
  useEffect(() => {
    if (lanDau.current) {
      lanDau.current = false;
      return;
    }
    tieuDe.current?.focus({ preventScroll: true });
  }, [viTri, phan]);

  const chon = (gia: number) => {
    onTraLoi(c.id, gia);
    huyHen();
    if (!laCauCuoi) hen.current = setTimeout(() => onCau(viTri + 1), TRE_TU_CHUYEN_MS);
  };

  const soThu = truoc + viTri + 1;
  const phanPH = phan === "PH" ? soCau : truoc;
  const phanHS = tong - phanPH;
  const dayPH = phan === "PH" ? ((viTri + 1) / soCau) * 100 : 100;
  const dayHS = phan === "HS" ? ((viTri + 1) / soCau) * 100 : 0;
  const thang = boDe.thang ?? [];
  // Câu dẫn chỉ hiện ở câu đầu mỗi phần. NGOẠI LỆ: câu dẫn bỏ lửng («… Bé thường…», bộ mầm non) là nửa đầu của TỪNG câu — ẩn đi thì câu mất nghĩa.
  const hienDan = !!boDe.cauDan && (viTri === 0 || /(…|\.\.\.)\s*$/.test(boDe.cauDan));
  // Câu dẫn của bộ đề (chữ engine, giữ nguyên) đã nói «không có câu nào đúng hay sai» thì lời của giao diện không nói lại ngay trên nó.
  const danDaNoi = hienDan && /không có câu nào đúng hay sai/i.test(boDe.cauDan ?? "");
  const loiDau =
    phan === "PH"
      ? `Phần này nói về chính ba/mẹ.${danDaNoi ? "" : " Không có câu nào đúng hay sai."}`
      : boDe.nguoiLonTraLoiHo
        ? "Phần 1 đã xong và được giữ trong tab này. Con còn nhỏ nên ba/mẹ quan sát và trả lời hộ, theo những gì thường thấy ở con."
        : `Phần 1 đã xong và được giữ trong tab này. Giờ đưa máy cho con để con tự chọn${danDaNoi ? "." : ", không có câu nào sai."}`;

  return (
    <section className="dv2-cau" aria-labelledby="dv2-cau-td" data-testid="disc-v2-lam-bai">
      <div className="dv2-tien">
        <div className="dv2-tien-hang">
          <span data-testid="disc-v2-phan">{phan === "PH" ? "Phần 1/2 · ba/mẹ" : "Phần 2/2 · con"}</span>
          {/* Đếm theo PHẦN đang làm; thanh hai đoạn bên dưới cho thấy toàn bài. */}
          <span aria-live="polite" data-testid="disc-v2-so-cau">
            Câu {viTri + 1}/{soCau}
          </span>
        </div>
        <div className="dv2-thanh" role="progressbar" aria-valuemin={0} aria-valuemax={tong} aria-valuenow={soThu} aria-valuetext={`Phần ${phan === "PH" ? 1 : 2} trên 2, câu ${viTri + 1} trên ${soCau}`} aria-label="Tiến độ làm bài">
          <span style={{ flex: phanPH }}>
            <i style={{ width: `${dayPH}%` }} />
          </span>
          <span style={{ flex: phanHS }}>
            <i style={{ width: `${dayHS}%` }} />
          </span>
        </div>
      </div>

      {viTri === 0 ? (
        <div className="dv2-ro">
          <PubAnh id={phan === "PH" ? ANH_RO.but : ANH_RO.doc} alt="" sizes="52px" />
          <span data-testid="disc-v2-loi-dau">{loiDau}</span>
        </div>
      ) : null}

      <div>
        {hienDan ? <p className="dq-dan">{boDe.cauDan}</p> : null}
        <h2 id="dv2-cau-td" ref={tieuDe} tabIndex={-1} className="dq" style={{ outline: "none" }}>
          {c.noiDung}
        </h2>
      </div>

      <div className="dv2-chon" role="group" aria-labelledby="dv2-cau-td">
        {thang.map((m) => (
          <button key={m.gia} type="button" className="dv2-muc" aria-pressed={daChon === m.gia} onClick={() => chon(m.gia)} disabled={dangCham}>
            <span className="nb" aria-hidden="true">
              {m.gia}
            </span>
            {m.mat ? (
              <span className="mat" aria-hidden="true">
                {m.mat}
              </span>
            ) : null}
            <span>{m.nhan}</span>
          </button>
        ))}
      </div>

      <div className="dv2-nut">
        <button
          type="button"
          className="btn btn-line"
          onClick={() => {
            huyHen();
            if (viTri === 0) onLui();
            else onCau(viTri - 1);
          }}
          disabled={dangCham}
        >
          Quay lại
        </button>
        {!laCauCuoi && daChon !== undefined ? (
          <button
            type="button"
            className="btn btn-line"
            onClick={() => {
              huyHen();
              onCau(viTri + 1);
            }}
          >
            Câu tiếp
          </button>
        ) : null}
        {laCauCuoi && daChon !== undefined ? (
          thieu >= 0 ? (
            <button type="button" className="btn btn-acc" onClick={() => onCau(thieu)}>
              Còn câu chưa trả lời, quay lại câu {thieu + 1}
            </button>
          ) : (
            <button type="button" className="btn btn-acc" onClick={onXongPhan} disabled={dangCham} aria-busy={dangCham} data-testid="disc-v2-xong-phan">
              {phan === "PH" ? "Sang phần của con" : dangCham ? "Đang chấm…" : "Xem kết quả"}
            </button>
          )
        ) : null}
      </div>
    </section>
  );
}

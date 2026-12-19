/** 14 thử thách khám phá thế mạnh — hai thử thách một trang A4, mỗi thẻ có chỗ để con kể hoặc vẽ lại. */
import { MAU_NHOM, THU_THACH } from "@/lib/goc-gia-dinh/qua/disc-noi-dung";
import { STICKER } from "@/lib/goc-gia-dinh/qua/disc-sticker";
import { TrangDisc } from "./trang";
import "@/app/(public)/pub-design/disc-v2.css";

const TEN_MON = "14 thử thách khám phá thế mạnh";
/** Màu dải đầu thẻ chỉ để dễ phân biệt, KHÔNG gắn thử thách với một nhóm tính cách nào. */
const MAU = [MAU_NHOM.D, MAU_NHOM.I, MAU_NHOM.S, MAU_NHOM.C];

export function ThuThach14() {
  const tong = Math.ceil(THU_THACH.length / 2);
  const trang = Array.from({ length: tong }, (_, i) => THU_THACH.slice(i * 2, i * 2 + 2));
  return (
    <>
      {trang.map((nhom, i) => (
        <TrangDisc key={i} mon={TEN_MON} so={i + 1} tong={tong} lop={i === 0 ? "dq-gon" : ""}>
          {i === 0 ? (
            <>
              <h2>14 thử thách khám phá thế mạnh</h2>
              <p>Để cả nhà chơi cùng nhau, không phải bài tập bắt buộc và không chấm điểm. Chọn thử thách nào cũng được, bỏ ngang cũng được. Người lớn đọc dòng “An toàn” trước khi bắt đầu.</p>
            </>
          ) : null}
          {nhom.map((t, j) => {
            const so = i * 2 + j + 1;
            const sticker = STICKER[(so - 1) % STICKER.length]!;
            return (
              <section key={t.ten} className="dq-tt" data-testid="disc-thu-thach">
                <div className="dq-tt-dau" style={{ background: MAU[(so - 1) % MAU.length]!.nen }}>
                  <h3>
                    {so}. {t.ten}
                  </h3>
                  <img src={`/portal/sticker/${sticker.tep}`} alt="" width={58} height={58} />
                </div>
                <p>
                  <strong>Độ tuổi:</strong> {t.tuoi} · <strong>Thời lượng:</strong> {t.thoiLuong}
                </p>
                <p>
                  <strong>Cần có:</strong> {t.vatLieu}
                </p>
                <ol>
                  {t.cachLam.map((c) => (
                    <li key={c}>{c}</li>
                  ))}
                </ol>
                <p>
                  <strong>Hỏi con sau khi chơi:</strong> {t.hoiSau}
                </p>
                <p>
                  <strong>An toàn:</strong> {t.anToan}
                </p>
                <div className="dq-o-viet">Chơi ngày ……… · Con kể hoặc vẽ lại:</div>
              </section>
            );
          })}
        </TrangDisc>
      ))}
    </>
  );
}

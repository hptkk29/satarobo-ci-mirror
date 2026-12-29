/**
 * Năm món của bộ quà «Con lớn lên mỗi ngày» — BẢN THUẦN: chỉ nhận props, KHÔNG đọc cookie/bộ nhớ trình duyệt/máy chủ, KHÔNG nạp CSS.
 * Mỗi khối `ggd-trang-in` là một trang A4. Dùng ở hai nơi: Public (`./mon`, thêm dấu «Hợp tuổi bé» đọc từ máy) và kho quà Cổng PH
 * (`components/portal/qua-suc-khoe`, kèm CSS in). Muốn đổi chữ/số liệu tài liệu ⇒ KHÔNG đổi ở đây (tài liệu giữ nguyên, HF6).
 */
import type { ReactNode } from "react";
import { DONG_TU_THEM, NGAY_TRONG_TUAN, THOI_QUEN_MAU } from "@/lib/goc-gia-dinh/qua/suc-khoe";
import { CAM_NANG, NGUON_CAM_NANG, type MaNguon } from "@/lib/goc-gia-dinh/qua/suc-khoe-cam-nang";
import { LICH_30_NGAY, THE_HOAT_DONG, type NhomHoatDong } from "@/lib/goc-gia-dinh/qua/suc-khoe-hoat-dong";
import { CAO_MM, cacToThuoc, CUOI_CM, DAU_CM, LE_MM, RONG_MM, THUOC_KIEM_MM } from "@/lib/goc-gia-dinh/qua/suc-khoe-thuoc-do";

/** Chỗ cắm tuỳ chọn của bộ thẻ: Public cắm dấu «Hợp tuổi bé»; Cổng PH không cắm gì (thẻ y như tài liệu). */
export type ChoCamBoThe = {
  /** Dấu hợp tuổi dưới đầu mỗi thẻ; nhận chuỗi tuổi của thẻ, vd «3–6 tuổi». */
  dauThe?: (tuoiThe: string) => ReactNode;
  /** Dòng giải thích dấu, chỉ ở trang đầu. */
  ghiChu?: ReactNode;
};

/** Màu + sticker CHÍNH THỨC theo nhóm hoạt động: để trẻ nhận ra loại việc; không mang nghĩa đánh giá. */
export const KIEU_NHOM: Readonly<Record<NhomHoatDong, { nen: string; nhan: string; sticker: string }>> = {
  "Vận động": { nen: "#ffe8d6", nhan: "#9a3d00", sticker: "sieu-nhan" },
  "Đọc sách": { nen: "#e8e0fb", nhan: "#4e237d", sticker: "doc-sach" },
  "Sáng tạo": { nen: "#ffe3ef", nhan: "#9d174d", sticker: "but-chi" },
  "Tư duy": { nen: "#dff0ff", nhan: "#0b4f8a", sticker: "tim-kiem" },
  STEM: { nen: "#dcf5ec", nhan: "#0f6b4a", sticker: "may-tinh" },
  "Trò chuyện": { nen: "#fff3c9", nhan: "#7a5200", sticker: "tim" },
};

function chia<T>(ds: readonly T[], moi: number): T[][] {
  return Array.from({ length: Math.ceil(ds.length / moi) }, (_, i) => ds.slice(i * moi, (i + 1) * moi));
}

function DauTrang({ ten, phu, sticker }: { ten: string; phu: string; sticker: string }) {
  return (
    <header className="skq-dau">
      <div>
        <h2>{ten}</h2>
        <p>{phu}</p>
      </div>
      {/* Sticker CHÍNH THỨC của Sata Robo. */}
      <img src={`/portal/sticker/${sticker}.webp`} alt="" width={72} height={72} />
    </header>
  );
}

export function BangThoiQuen() {
  return (
    <div className="ggd-trang-in skq">
      <DauTrang ten="Bảng thói quen tuần này" phu="Làm được thì tô một ngôi sao hay vẽ gì tuỳ thích. Ô trống không sao cả, tuần sau làm tiếp." sticker="khen" />
      <p className="skq-dien">Tuần từ ngày ………… đến ngày ………… · Bảng của: …………………</p>
      <div className="skq-bang" role="table" aria-label="Bảng đánh dấu theo ngày">
        <div role="row">
          <span role="columnheader">Việc cả nhà chọn</span>
          {NGAY_TRONG_TUAN.map((n) => (
            <span key={n} role="columnheader">
              {n}
            </span>
          ))}
        </div>
        {[...THOI_QUEN_MAU, ...Array.from({ length: DONG_TU_THEM }, () => "")].map((v, i) => (
          <div key={v || `them-${i}`} role="row">
            <span role="rowheader">{v}</span>
            {NGAY_TRONG_TUAN.map((n) => (
              <span key={n} role="cell" />
            ))}
          </div>
        ))}
      </div>
      <p>Gạch bỏ việc chưa hợp với nhà mình. Bảng này để cùng nhớ việc, không phải để chấm điểm sức khoẻ hay so con với ai.</p>
      <div className="skq-o-viet">Tuần này cả nhà vui nhất khi:</div>
    </div>
  );
}

export function Lich30Ngay() {
  return (
    <>
      {chia(LICH_30_NGAY, 10).map((trang, i, tat) => (
        <div key={trang[0]!.ngay} className="ggd-trang-in skq">
          <DauTrang ten={`Lịch 30 ngày cùng con (${i + 1}/${tat.length})`} phu="Làm theo thứ tự hay chọn ngày bất kỳ đều được. Bỏ lỡ không cần làm bù." sticker="an-mung" />
          <ol className="skq-lich">
            {trang.map((m) => (
              <li key={m.ngay}>
                <span className="skq-ngay" style={{ background: KIEU_NHOM[m.nhom].nen, color: KIEU_NHOM[m.nhom].nhan }}>
                  Ngày {m.ngay}
                </span>
                <span>
                  <b>{m.ten}</b> <i style={{ color: KIEU_NHOM[m.nhom].nhan }}>({m.nhom})</i>
                  <br />
                  {m.lam}
                </span>
                <span className="skq-o" aria-hidden="true" />
              </li>
            ))}
          </ol>
          <p className="skq-chu">Người lớn chọn mức phù hợp tuổi con và ở cạnh khi chơi có nước, vật nhỏ, kéo hoặc khi ra ngoài.</p>
          <div className="skq-o-viet">Trong mười ngày này, hôm cả nhà thích nhất là ngày … vì:</div>
        </div>
      ))}
    </>
  );
}

export function BoTheHoatDong({ dauThe, ghiChu }: ChoCamBoThe = {}) {
  return (
    <>
      {chia(THE_HOAT_DONG, 4).map((trang, i, tat) => (
        <div key={trang[0]!.ten} className="ggd-trang-in skq">
          <p className="skq-chu">
            Bộ thẻ hoạt động · trang {i + 1}/{tat.length} · cắt theo đường đứt. Độ tuổi là gợi ý; người lớn quyết định theo khả năng của con.
          </p>
          {i === 0 ? (ghiChu ?? null) : null}
          <div className="skq-the-luoi">
            {trang.map((t) => (
              // KHÔNG dùng <article>: `public/pub/fx.js` giấu mọi <li> trong đó tới khi cuộn tới.
              <div key={t.ten} className="skq-the" style={{ borderTopColor: KIEU_NHOM[t.nhom].nhan }}>
                <div className="skq-the-dau" style={{ background: KIEU_NHOM[t.nhom].nen }}>
                  <div>
                    <small style={{ color: KIEU_NHOM[t.nhom].nhan }}>{t.nhom}</small>
                    <h3>{t.ten}</h3>
                  </div>
                  <img src={`/portal/sticker/${KIEU_NHOM[t.nhom].sticker}.webp`} alt="" width={56} height={56} />
                </div>
                {dauThe ? dauThe(t.tuoi) : null}
                <p>
                  <b>Tuổi:</b> {t.tuoi} · <b>Thời lượng:</b> {t.phut}
                </p>
                <p>
                  <b>Vật liệu:</b> {t.vatLieu}
                </p>
                <ol>
                  {t.buoc.map((b) => (
                    <li key={b}>{b}</li>
                  ))}
                </ol>
                <p className="skq-antoan">
                  <b>An toàn:</b> {t.anToan}
                </p>
                <p className="skq-da-choi">Chơi ngày ……… · Lần sau muốn đổi: ……………</p>
              </div>
            ))}
          </div>
        </div>
      ))}
    </>
  );
}

const STICKER_THUOC = ["chao", "khen", "an-mung", "sieu-nhan", "doc-sach", "tot-nghiep"] as const;

/**
 * `cheDo="in"` (mặc định, kho quà Cổng PH): đủ tài liệu để IN — hướng dẫn in/dán + «thước kiểm 10 cm» trên mỗi tờ.
 * `cheDo="xem"` (Public Site, Owner 02/12 HF6): CHỈ XEM trên màn hình — không hướng dẫn in, không thước kiểm; Public hiện thêm khối «Mở trong Cổng PH».
 * Cảnh báo y tế và hình các tờ thước giữ nguyên ở cả hai chế độ.
 */
export function ThuocDo({ cheDo = "in" }: { cheDo?: "in" | "xem" } = {}) {
  const to = cacToThuoc();
  const choIn = cheDo === "in";
  return (
    <>
      <div className="ggd-trang-in skq">
        <DauTrang ten="Thước đo «Hành trình khôn lớn»" phu={`${to.length} tờ thước, từ ${DAU_CM} đến ${CUOI_CM} cm. Thước theo dõi ở nhà, không thay cho đo y tế.`} sticker="chao" />
        {choIn ? (
        <ol className="skq-buoc">
          <li>
            Trong hộp in chọn giấy A4, khổ dọc, tỉ lệ <b>100%</b> (hay «Kích thước thực»). <b>Không</b> chọn «Vừa trang» hay «Fit to page».
          </li>
          <li>In thử một tờ. Đặt thước kẻ thật lên «thước kiểm 10 cm»: phải đúng 10 cm. Lệch thì chỉnh lại tỉ lệ rồi in lại, đừng dùng tờ lệch. Kiểm cả từng tờ còn lại.</li>
          <li>Cắt bỏ phần giấy phía dưới vạch đầu của tờ 2 trở đi. Đặt vạch đầu của tờ sau trùng khít lên vạch cuối của tờ trước (cùng một số), rồi dán băng dính.</li>
          <li>
            Chọn mảng tường phẳng, thẳng, sàn cứng không trải thảm. Dùng thước dây đo <b>từ sàn lên {DAU_CM} cm</b>, đánh dấu, rồi dán vạch «{DAU_CM}» của tờ 1 đúng dấu đó. Giữ thước thẳng đứng.
          </li>
          <li>Dán xong, đo lại bằng thước dây từ sàn đến vạch 100 để kiểm.</li>
          <li>Khi đo: bé cởi giày, đứng thẳng, gót, mông, lưng chạm tường, mắt nhìn ngang; đặt một cuốn sách bìa cứng nằm ngang trên đỉnh đầu, sát tường, rồi đánh dấu và ghi ngày.</li>
        </ol>
        ) : null}
        <p className="skq-chu">Dùng cho trẻ đã tự đứng vững. Cần người lớn khi cắt, dán trên cao. Muốn biết chiều cao chính xác, đo tại cơ sở y tế.</p>
      </div>
      {to.map((t) => (
        <div key={t.so} className="ggd-trang-in skq skq-trang-thuoc">
          <div className="skq-cuon" role="group" tabIndex={0} aria-label={`Tờ thước ${t.so}, cuộn ngang để xem hết`}>
            <div className="skq-thuoc-hang">
            <svg width={`${RONG_MM}mm`} height={`${CAO_MM}mm`} viewBox={`0 0 ${RONG_MM} ${CAO_MM}`} role="img" aria-label={`Tờ thước ${t.so}: từ ${t.tuCm} đến ${t.denCm} cm`}>
              <line x1="0.5" y1={LE_MM} x2="0.5" y2={CAO_MM - LE_MM} stroke="#000" strokeWidth="0.5" />
              {t.vach.map((v) => (
                <line key={`${v.cm}-${v.mm}`} x1="0" y1={v.y} x2={v.dai} y2={v.y} stroke="#000" strokeWidth={v.mm === 0 ? 0.4 : 0.2} />
              ))}
              {t.vach
                .filter((v) => v.so !== null)
                .map((v) => (
                  <text key={v.cm} x="25" y={v.y + 1.8} fontSize={v.so! % 10 === 0 ? 7 : 4} fontWeight={v.so! % 10 === 0 ? 700 : 400} fill="#000">
                    {v.so}
                  </text>
                ))}
              <text x="45" y={CAO_MM / 2} fontSize="4" fill="#000">
                Tờ {t.so}/{t.tongSo}: {t.tuCm}–{t.denCm} cm
              </text>
              <text x="45" y={CAO_MM / 2 + 7} fontSize="3.2" fill="#000">
                Thước theo dõi ở nhà
              </text>
            </svg>
            <aside className="skq-thuoc-ben">
              <img className="skq-logo" src="/brand/logo-satarobo-tron.png" alt="Sata Robo" width={80} height={80} />
              <b>
                Hành trình khôn lớn · tờ {t.so}/{t.tongSo}
              </b>
              <img src={`/portal/sticker/${STICKER_THUOC[(t.so - 1) % STICKER_THUOC.length]}.webp`} alt="" width={150} height={170} />
              <p>Mốc đã đo trong đoạn này:</p>
              {[1, 2, 3, 4].map((i) => (
                <p key={i} className="skq-moc">
                  Ngày ……/……/…… · …… cm
                </p>
              ))}
            </aside>
            </div>
            {choIn ? (
            <figure className="skq-kiem">
              <svg width={`${THUOC_KIEM_MM + 2}mm`} height="10mm" viewBox={`0 0 ${THUOC_KIEM_MM + 2} 10`} role="img" aria-label="Thước kiểm 10 cm">
                <path d={`M1 2V8M1 5H${THUOC_KIEM_MM + 1}M${THUOC_KIEM_MM + 1} 2V8`} stroke="#000" strokeWidth="0.4" fill="none" />
              </svg>
              <figcaption>Thước kiểm: đoạn này phải dài đúng 10 cm. In ở tỉ lệ 100%.</figcaption>
            </figure>
            ) : null}
          </div>
        </div>
      ))}
    </>
  );
}

export function CamNang() {
  const dungNguon = Object.keys(NGUON_CAM_NANG) as MaNguon[];
  const so = (m: MaNguon) => dungNguon.indexOf(m) + 1;
  return (
    <>
      {chia(CAM_NANG, 2).map((trang, i, tat) => (
        <div key={trang[0]!.ten} className="ggd-trang-in skq">
          <DauTrang ten={`Cẩm nang thói quen theo tuổi (${i + 1}/${tat.length})`} phu="Tóm tắt khuyến nghị chung cho trẻ khoẻ mạnh, không thay lời bác sĩ. Con có bệnh nền thì hỏi bác sĩ trước." sticker="doc-sach" />
          {trang.map((nhom) => (
            <section key={nhom.ten} className="skq-nhom">
              <h3>{nhom.ten}</h3>
              <ul>
                {nhom.khuyen.map((k) => (
                  <li key={k.noiDung}>
                    <b>{k.chuDe}:</b> {k.noiDung} <sup>[{so(k.nguon)}]</sup>
                  </li>
                ))}
              </ul>
              <p>
                <b>Làm cùng con:</b> {nhom.goiY}
              </p>
            </section>
          ))}
          {i === tat.length - 1 && (
            <section className="skq-nguon">
              <h3>Nguồn (đọc ngày 29/11/2026)</h3>
              <ol>
                {dungNguon.map((m) => (
                  <li key={m}>
                    <a href={NGUON_CAM_NANG[m].url} target="_blank" rel="noopener noreferrer">
                      {NGUON_CAM_NANG[m].ten}
                    </a>
                    <span className="skq-url"> {NGUON_CAM_NANG[m].url}</span>
                  </li>
                ))}
              </ol>
            </section>
          )}
        </div>
      ))}
    </>
  );
}

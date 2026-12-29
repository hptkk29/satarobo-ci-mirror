/**
 * Trang hub «Góc gia đình» `/goc-gia-dinh` (Figma 227:207805 · 227:226190 · 227:229055).
 * Ba điểm bắt đầu theo cờ tính năng. Mục quà CHỈ giới thiệu (không nút nhận, không «Tải xuống»): lời mời nhận quà chỉ xuất hiện sau khi
 * phụ huynh đã dùng công cụ, ngay trong công cụ đó. Tên bộ quà chỉ hiện khi bộ đang được mời (`boQuaDeMoiVaCapMoi`).
 */
import Link from "next/link";
import { ArrowRight, Clock, Gift, Lock, PhoneOff, User } from "lucide-react";
import { AN_LOI_HUA_QUA } from "@/lib/goc-gia-dinh/an-loi-hua-qua";
import { DUONG_DAN_QUA, NGUON_QUA, type BoQua, type NguonQua } from "@/lib/goc-gia-dinh/hop-dong";
import { NHAN_BO_QUA } from "../nhan-bo-qua";
import { DoHub } from "./do-hub";
import { LOP_GGD2 } from "./phong";
import { BiaChu } from "./mon-qua";
import { BonRobot, KeSach } from "./hinh-loi-vao";
import "@/app/(public)/pub-design/ggd2-khoi.css";
import "@/app/(public)/pub-design/ggd2-loi-vao.css";

type Diem = { ma: NguonQua; cau: string; ten: string; phu: string; y: readonly string[]; nut: string; href: string };

const DIEM: readonly Diem[] = [
  {
    ma: "disc",
    cau: "Tôi muốn hiểu cách con suy nghĩ và giao tiếp",
    ten: "Khám phá DISC",
    phu: "Con sẽ là Robot tính cách nào?",
    y: ["Bài chia 2 phần: ba mẹ làm trước, rồi tới con", "Gặp Robot của con và đọc báo cáo cùng nhau"],
    nut: "Khám phá Robot của con",
    href: "/disc",
  },
  {
    ma: "suc-khoe",
    cau: "Tôi muốn con lớn lên khỏe mạnh, ăn ngủ đúng nếp",
    ten: "Sức khỏe cả nhà",
    phu: "Cùng con lớn lên khỏe mạnh.",
    y: ["Khảo sát ngắn cho từng thành viên", "Gợi ý theo độ tuổi"],
    nut: "Xem công cụ sức khỏe",
    href: "/suc-khoe",
  },
  {
    ma: "tu-sach",
    cau: "Tôi muốn tìm sách hay và trò chơi tư duy cho con",
    ten: "Tủ sách gia đình",
    phu: "Mở sách, mở cả một thế giới khám phá.",
    y: ["Sách chọn lọc cho cả nhà", "Kho khám phá và trò chơi tư duy"],
    nut: "Vào tủ sách",
    href: "/tu-sach",
  },
];

const BIA_DAU: Record<NguonQua, string> = { disc: "chao", "suc-khoe": "tim", "tu-sach": "doc-sach" };

export function HubGocGiaDinh({ bat, boQua, daNhan }: {
  /** Tính năng đang bật. */
  bat: Readonly<Record<NguonQua, boolean>>;
  /** Bộ quà đang được MỜI (null ⇒ không giới thiệu bộ đó). */
  boQua: Readonly<Record<NguonQua, BoQua | null>>;
  /** Bộ máy này mở lại được (máy chủ đọc thẻ). */
  daNhan: readonly NguonQua[];
}) {
  const diem = DIEM.filter((d) => bat[d.ma]);
  const qua = AN_LOI_HUA_QUA ? [] : NGUON_QUA.flatMap((n) => (bat[n] && boQua[n] ? [boQua[n]] : []));
  return (
    <div className={`g2-hub ${LOP_GGD2}`}>
      <DoHub />
      <header className="g2-hub-dau">
        <div className="g2-hub-khung g2-hub-dau-luoi">
          <div>
            <p className="g2-eyebrow g2-tc-nhan">Góc gia đình</p>
            <h1 className="g2-d1 g2-tc-tieu-de">
              Mỗi ngày <br />
              hiểu con hơn.
            </h1>
            <p className="g2-body-l g2-hub-dan">
              Ba công cụ nhỏ để ba mẹ hiểu tính cách, theo dõi sức khỏe và cùng con khám phá thế giới học tập. Chọn điều ba mẹ đang quan tâm,
              làm khi rảnh.
            </p>
            <ul className="g2-hub-hua g2-label">
              <li>
                <User size={16} aria-hidden="true" /> Không cần đăng nhập
              </li>
              <li>
                <Clock size={16} aria-hidden="true" /> Dùng công cụ nào trước cũng được
              </li>
            </ul>
          </div>
          <div className="g2-hub-anh">
            <img src="/portal/sticker/chao.webp" alt="" width={289} height={420} />
          </div>
        </div>
      </header>

      <section className="g2-hub-khung g2-hub-chon" aria-labelledby="g2-hub-chon-t">
        <p className="g2-eyebrow g2-hub-mo-nhan">Ba mẹ đang quan tâm điều gì?</p>
        <h2 id="g2-hub-chon-t" className="g2-d2 g2-hoa">
          Chọn một điểm bắt đầu
        </h2>
        <ul className="g2-hub-ds">
          {diem.map((d) => {
            const bo = AN_LOI_HUA_QUA ? null : boQua[d.ma];
            return (
              <li key={d.ma} className="g2-hub-hang" data-diem={d.ma}>
                <div className="g2-hub-chu">
                  <p className="g2-title g2-hub-cau">{d.cau}</p>
                  <h3 className="g2-h2 g2-hoa">
                    <Link href={d.href}>
                      {d.ten} <ArrowRight size={20} strokeWidth={2} aria-hidden="true" />
                    </Link>
                  </h3>
                  <p className="g2-body g2-hub-phu">{d.phu}</p>
                  <ul className="g2-hub-y g2-small">
                    {d.y.map((y) => (
                      <li key={y}>{y}</li>
                    ))}
                    {bo ? <li>Bộ quà {bo.ten}</li> : null}
                  </ul>
                  <Link className="g2-nut g2-nut--muc g2-hub-nut" href={d.href}>
                    {d.nut}
                  </Link>
                </div>
                <div className={`g2-hub-hinh g2-hub-hinh--${d.ma}`} aria-hidden="true">
                  {d.ma === "disc" ? <BonRobot vtKhu="goc-gia-dinh/the-disc" /> : d.ma === "suc-khoe" ? <img src="/portal/sticker/tim.webp" alt="" loading="lazy" /> : <KeSach />}
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      {qua.length > 0 || daNhan.length > 0 ? (
        <section className="g2-hub-qua" aria-labelledby="g2-hub-qua-t">
          <div className="g2-hub-khung">
            {qua.length > 0 ? (
              <>
                <h2 id="g2-hub-qua-t" className="g2-h1 g2-hoa">
                  Mỗi công cụ có một bộ quà riêng
                </h2>
                <p className="g2-small g2-hub-phu">Kết quả luôn xem được đầy đủ, không cần để lại thông tin.</p>
                <ul className="g2-hub-qua-ds">
                  {qua.map((b) => (
                    <li key={b.nguon} className={`ggd2 g2-mon g2-mon--xem g2-mon--${b.nguon}`}>
                      <div className="g2-mon-san">
                        <div className="g2-mon-bia">
                          <BiaChu bo={b.nguon} dau="Sata Robo · bộ quà" ten={b.ten} hinh={`/portal/sticker/${BIA_DAU[b.nguon]}.webp`} />
                        </div>
                      </div>
                      <div className="g2-mon-chu">
                        <h3 className="g2-title">{b.ten}</h3>
                        <p className="g2-small g2-mon-cong">{b.moTa}</p>
                        <p className="g2-caption g2-mon-dang">{b.mon.length} món</p>
                      </div>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <h2 id="g2-hub-qua-t" className="g2-h2 g2-hoa">
                Quà đã nhận
              </h2>
            )}
            {daNhan.length > 0 ? (
              <p className="g2-hub-mo-lai g2-small" data-loi-vao-qua="">
                <Gift size={16} aria-hidden="true" /> Đã nhận quà trước đây?
                {daNhan.map((n) => (
                  <Link key={n} className="g2-lk" href={DUONG_DAN_QUA(n)} prefetch={false}>
                    Mở quà đã nhận · {NHAN_BO_QUA[n]}
                  </Link>
                ))}
              </p>
            ) : null}
          </div>
        </section>
      ) : null}

      <section className="g2-hub-khung g2-hub-tin" aria-label="Cam kết khi dùng Góc gia đình">
        <ul>
          <li>
            <User size={20} aria-hidden="true" />
            <p className="g2-body-sb">Không cần tài khoản</p>
            <p className="g2-small">Làm ngay trên trình duyệt. Không mật khẩu.</p>
          </li>
          <li>
            <Lock size={20} aria-hidden="true" />
            <p className="g2-body-sb">Chuyện của con không đưa vào phiếu quà</p>
            <p className="g2-small">Câu trả lời và số đo không gửi kèm khi nhận quà. Sata Robo không đăng kết quả ở đâu cả.</p>
          </li>
          <li>
            <PhoneOff size={20} aria-hidden="true" />
            <p className="g2-body-sb">Tư vấn là lựa chọn riêng</p>
            <p className="g2-small">Tư vấn khóa học là một ô chọn riêng, không tích sẵn. Từ chối vẫn nhận đủ quà.</p>
          </li>
        </ul>
      </section>
    </div>
  );
}

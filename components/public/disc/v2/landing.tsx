/**
 * Trang giới thiệu DISC V2 (Góc gia đình), bố cục theo Figma «DISC · Landing» (227:208299 · 227:229452): hero → bốn Robot → ba bước → bộ quà
 * → hỏi đáp; khối «làm xong có gì + minh hoạ kết quả» (không có trong khung vẽ) đứng CUỐI trang. Nút Bắt đầu vẫn nằm ở màn đầu 375×812.
 * Server component. Số câu, thời lượng, tên Robot và một dòng tả mỗi xu hướng đọc từ động cơ (truyền vào từ `page.tsx`) — không gõ cứng.
 * Chữ trong Figma là dữ liệu giả: câu nói về con người / dữ liệu gia đình giữ theo mã, không chép từ khung vẽ.
 */
import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, Clock, User } from "lucide-react";
import { ORobot } from "@/components/public/goc-gia-dinh/v2/o-robot";
import { vtRobotGgd } from "@/components/public/goc-gia-dinh/v2/vi-tri-anh";
import { LOP_GGD2 } from "@/components/public/goc-gia-dinh/v2/phong";
import type { KetQuaMinhHoa, NhomHienThi } from "@/lib/disc/ket-qua-cong-khai/kieu";
import { dieuKienNhanHoSo } from "@/lib/disc/tien-trinh/hop-dong";
import { cauGiuBaiLam } from "./giu-bai";
import { XemTruocKetQua } from "./xem-truoc-ket-qua";
import { DoXemTrang } from "./do-xem-trang";
import "@/app/(public)/pub-design/disc.css";
import "@/app/(public)/pub-design/disc-v2.css";

type PhanBai = { soCau: string; phut: string | null };

export function LandingDiscV2({
  moBai,
  nhom,
  soCau,
  phut,
  haiPhan = null,
  mau = null,
  khoiQua = null,
  coQua,
}: {
  /** U-01 (BẮT BUỘC, không mặc định): bộ quà có chạy không (cờ V2). Tắt ⇒ trang không nhắc «bộ quà» ở bất kỳ câu nào. */
  coQua: boolean;
  moBai: boolean;
  nhom: readonly NhomHienThi[];
  /** Tổng số câu một lượt (ba/mẹ + con), vd «44–48»; null ⇒ động cơ chưa sẵn sàng, không nói số. */
  soCau: string | null;
  /** Thời lượng ước lượng theo bảng của động cơ, vd «11–16». */
  phut: string | null;
  /** Số câu + thời lượng TỪNG phần, cũng đọc từ động cơ. */
  haiPhan?: { baMe: PhanBai; con: PhanBai } | null;
  /** Màn kết quả mẫu (điểm ví dụ, chữ của động cơ). */
  mau?: KetQuaMinhHoa | null;
  /** Khối bộ quà (máy chủ dựng, chỉ khi đang mời được món thật). */
  khoiQua?: ReactNode;
}) {
  return (
    <div className={`${LOP_GGD2} dv2 dv2-ld`}>
      <DoXemTrang />
      <header className="dv2-hero">
        <div className="dv2-khung-ld dv2-hero-grid">
          <div className="dv2-hero-chu">
            <nav className="crumb" aria-label="Breadcrumb">
              <Link href="/">Trang chủ</Link>
              <span aria-hidden="true">/</span>
              <span aria-current="page">Khám phá DISC</span>
            </nav>
            <p className="g2-body-sb dv2-mao">Khám phá DISC · dành cho ba mẹ và con</p>
            <h1 className="g2-d1 dv2-hoa">Mỗi đứa trẻ đều có những thế mạnh riêng.</h1>
            <p className="g2-lead dv2-lead">Cùng khám phá Robot tính cách và tìm hiểu cách đồng hành phù hợp với con.</p>
            <ul className="g2-small-sb dv2-diem" data-testid="disc-v2-thong-so">
              <li>
                <User aria-hidden="true" size={18} />
                Không cần đăng nhập
              </li>
              {soCau ? (
                <li>
                  <BookOpen aria-hidden="true" size={18} />
                  Cả hai phần: {soCau} câu
                </li>
              ) : null}
              {soCau && phut ? (
                <li>
                  <Clock aria-hidden="true" size={18} />
                  Tổng khoảng {phut} phút
                </li>
              ) : null}
            </ul>
            <div className="dv2-cta">
              {moBai ? (
                <Link href="/disc/bat-dau" className="g2-nut g2-nut--cta g2-nut--lon dv2-batdau" data-testid="disc-v2-bat-dau">
                  Khám phá Robot của con
                  <ArrowRight aria-hidden="true" size={18} />
                </Link>
              ) : (
                <button type="button" className="g2-nut g2-nut--cta g2-nut--lon dv2-batdau" disabled aria-describedby="disc-v2-chua-mo">
                  Khám phá Robot của con
                  <ArrowRight aria-hidden="true" size={18} />
                </button>
              )}
              <p className="g2-small dv2-nhan-lai">
                Đã lưu kết quả trước đó? <Link href="/kich-hoat?disc=1">Nhận kết quả bằng mã</Link>
              </p>
            </div>
            {moBai ? null : (
              <p id="disc-v2-chua-mo" className="g2-small dv2-chua-mo">
                Bài khám phá đang được hoàn thiện, sẽ mở sớm.
              </p>
            )}
          </div>
          {/* Sân khấu nhân vật: chỉ trang trí, tên bốn Robot đã có chữ ở khối ngay dưới. */}
          <div className="dv2-san" aria-hidden="true">
            {nhom.map((n) => (
              <ORobot key={n.ma} nhom={n.ma} co="M" ten={n.nhanVat} phu={`${n.ma} · ${n.ten}`} className={`dv2-san-o o${n.ma}`} vt={vtRobotGgd("disc/dau-trang", n.ma)} />
            ))}
            <span className="dv2-san-hoi">?</span>
          </div>
        </div>
      </header>

      <section className="dv2-muc-trang" aria-labelledby="disc-v2-bon">
        <div className="dv2-khung-ld">
          <div className="dv2-dau-doi">
            <div>
              <p className="g2-eyebrow dv2-mat">Bốn nhân vật</p>
              <h2 id="disc-v2-bon" className="g2-d2 dv2-hoa">Bốn Robot, bốn cách nhìn thế giới</h2>
            </div>
            <p>Không Robot nào giỏi hơn Robot nào. Mỗi người là pha trộn của cả bốn, chỉ khác ở chỗ nét nào đậm hơn.</p>
          </div>
          <ul className="dv2-bon-ro" aria-label="Bốn Robot tính cách">
            {nhom.map((n) => (
              <li key={n.ma} className={`r${n.ma}`}>
                {/* Thẻ Robot dùng chung; ở điện thoại chỉ còn ô ảnh, tên + xu hướng chuyển sang cột chữ bên cạnh. */}
                <div className="dv2-ro-the">
                  <ORobot nhom={n.ma} co="M" ten={n.nhanVat} phu={`${n.ma} · ${n.ten}`} vt={vtRobotGgd("disc/bon-robot", n.ma)} />
                </div>
                <p className="dv2-ro-ten">
                  <b className="g2-title">{n.nhanVat}</b>
                  <span className="g2-small-sb">
                    {n.ma} · {n.ten}
                  </span>
                </p>
                <p className="g2-body dv2-ro-mo">{n.motDong}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="dv2-muc-trang" aria-labelledby="disc-v2-buoc">
        <div className="dv2-khung-ld dv2-hanh-trinh">
          <div>
            <p className="g2-eyebrow dv2-mat">Hành trình</p>
            <h2 id="disc-v2-buoc" className="g2-d2 dv2-hoa">{phut ? `Ba bước, khoảng ${phut} phút` : "Ba bước"}</h2>
          </div>
          <ol className="dv2-buoc">
            <li>
              <h3 className="g2-title-l">Đăng ký và chọn lớp của con</h3>
              <p>{dieuKienNhanHoSo(coQua)} Sau đó chọn lớp của con để có đúng bộ câu hỏi. Không hỏi tên con, không hỏi ngày tháng năm sinh.</p>
            </li>
            <li>
              <h3 className="g2-title-l">Ba/mẹ trả lời trước, rồi tới phần của con</h3>
              {haiPhan ? (
                <ol className="dv2-hai-phan" aria-label="Bài chia 2 phần">
                  <li>
                    <b>Phần 1: ba/mẹ</b>
                    <span>
                      {haiPhan.baMe.soCau} câu về chính mình{haiPhan.baMe.phut ? `, khoảng ${haiPhan.baMe.phut} phút` : ""}
                    </span>
                  </li>
                  <li>
                    <b>Phần 2: con</b>
                    <span>
                      {haiPhan.con.soCau} câu, tuỳ lớp{haiPhan.con.phut ? `, khoảng ${haiPhan.con.phut} phút` : ""}
                    </span>
                  </li>
                </ol>
              ) : null}
              <p>Với bé mầm non và lớp 1–2, ba/mẹ quan sát và trả lời hộ theo những gì thường thấy ở bé.</p>
              {moBai && haiPhan ? <p className="dv2-nghi">{cauGiuBaiLam()}</p> : null}
            </li>
            <li>
              <h3 className="g2-title-l">Xem kết quả ngay</h3>
              <p>Kết quả hiện ngay sau câu cuối để ba mẹ đọc cùng con. Hồ sơ Robot tính cách gửi qua email nếu ba mẹ muốn giữ lại.</p>
            </li>
          </ol>
        </div>
      </section>

      {khoiQua}

      <section className="dv2-muc-trang" aria-labelledby="disc-v2-dung">
        <div className="dv2-khung-ld dv2-hoi-cot">
          <div>
            <p className="g2-eyebrow dv2-mat">Tìm hiểu thêm</p>
            <h2 id="disc-v2-dung" className="g2-d2 dv2-hoa">Về DISC và bài làm</h2>
          </div>
          <div className="dv2-hoi">
            <details open>
              <summary>Đây có phải bài kiểm tra tâm lý không?</summary>
              <p>
                Không. DISC mô tả xu hướng hành vi, không chẩn đoán tâm lý, không đo thông minh hay năng lực, không dán nhãn con. Bộ câu hỏi do SATA ROBO biên soạn theo mô hình DISC và chưa được chuẩn hoá trên dữ liệu người Việt.
              </p>
            </details>
            <details>
              <summary>Con còn nhỏ thì làm thế nào?</summary>
              <p>Với bé mầm non và lớp 1–2, ba/mẹ quan sát và trả lời hộ theo những gì thường thấy ở bé. Từ lớp 3, con tự làm phần của mình.</p>
            </details>
            <details>
              <summary>Dữ liệu của gia đình đi đâu?</summary>
              <p>
                Ba mẹ đăng ký bằng số điện thoại để Sata Robo lưu số này và cấp {coQua ? "hồ sơ, bộ quà" : "hồ sơ"} cho gia đình. Không hỏi tên con, không hỏi năm sinh. Khi xem kết quả, câu trả lời cùng lớp của con được gửi tới máy chủ để chấm rồi bỏ, không lưu. Bài làm dở và kết quả chỉ nằm trong tab này, đóng tab là mất. Xem{" "}
                <Link href="/chinh-sach-bao-mat">chính sách bảo mật</Link>.
              </p>
            </details>
          </div>
        </div>
      </section>

      <section className="dv2-muc-trang dv2-nen-am" aria-labelledby="disc-v2-nhan">
        <div className={`dv2-khung-ld${mau ? " dv2-hai-cot" : ""}`}>
          <div>
            <h2 id="disc-v2-nhan" className="g2-d2 dv2-hoa">Làm xong, ba mẹ có gì trong tay</h2>
            <ul className="dv2-nhan">
              <li>
                <strong>Robot tính cách của con</strong> cùng biểu đồ bốn xu hướng của đúng lượt làm này.
              </li>
              <li>
                <strong>Cách nói chuyện và đồng hành</strong>: câu nên nói, câu nên tránh, một việc làm được ngay tối nay.
              </li>
              <li>
                <strong>Chỗ ba mẹ và con khác nhịp</strong>, khi hai hồ sơ có điểm vênh.
              </li>
            </ul>
          </div>
          {mau ? <XemTruocKetQua mau={mau} /> : null}
        </div>
      </section>
    </div>
  );
}

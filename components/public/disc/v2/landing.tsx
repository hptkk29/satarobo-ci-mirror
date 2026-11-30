/**
 * Trang giới thiệu DISC V2 (Góc gia đình) — NGẮN: nhìn thấy nút Bắt đầu ngay màn đầu 375×812, không bắt đọc lý thuyết.
 * Server component. Số câu, thời lượng, tên Robot đọc từ động cơ (truyền vào từ `page.tsx`) — không gõ cứng.
 */
import Link from "next/link";
import { PubAnh } from "@/components/public/pub-design/pub-anh";
import type { KetQuaMinhHoa, NhomHienThi } from "@/lib/disc/ket-qua-cong-khai/kieu";
import { ANH_ROBOT } from "./robot";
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
}: {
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
}) {
  return (
    <div className="dv2">
      <DoXemTrang />
      <header className="dv2-hero">
        <div className="wrap dv2-hero-grid">
          <div className="dv2-hero-chu">
            <nav className="crumb" aria-label="Breadcrumb">
              <Link href="/">Trang chủ</Link>
              <span aria-hidden="true">/</span>
              <span aria-current="page">Khám phá DISC</span>
            </nav>
            <h1>Mỗi đứa trẻ đều có những thế mạnh riêng.</h1>
            <p className="dv2-lead">Cùng khám phá Robot tính cách và tìm hiểu cách đồng hành phù hợp với con.</p>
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
            {moBai ? (
              <Link href="/disc/bat-dau" className="btn btn-acc dv2-batdau" data-testid="disc-v2-bat-dau">
                Bắt đầu khám phá
              </Link>
            ) : (
              <>
                <button type="button" className="btn btn-acc dv2-batdau" disabled aria-describedby="disc-v2-chua-mo">
                  Bắt đầu khám phá
                </button>
                <p id="disc-v2-chua-mo" className="dv2-nho">
                  Bài khám phá đang được hoàn thiện, sẽ mở sớm.
                </p>
              </>
            )}
            <p className="dv2-nho" data-testid="disc-v2-thong-so">
              Miễn phí, xem kết quả ngay, không cần số điện thoại.
              {soCau ? ` Cả hai phần: ${soCau} câu${phut ? `, khoảng ${phut} phút` : ""}.` : ""}
            </p>
            {moBai && haiPhan ? <p className="dv2-nho dv2-nghi">{cauGiuBaiLam()}</p> : null}
          </div>
          {mau ? <XemTruocKetQua mau={mau} /> : null}
        </div>
      </header>

      <section className="dv2-khoi" aria-labelledby="disc-v2-nhan">
        <div className="wrap dv2-hep">
          <h2 id="disc-v2-nhan">Làm xong, ba mẹ có gì trong tay</h2>
          <ul className="dv2-doi-robot" aria-label="Bốn Robot tính cách">
            {nhom.map((n) => (
              <li key={n.ma} className={`dv2-robot r${n.ma}`}>
                <PubAnh id={ANH_ROBOT[n.ma]} alt="" sizes="(max-width: 860px) 22vw, 170px" />
                <span>{n.nhanVat}</span>
              </li>
            ))}
          </ul>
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
      </section>

      <section className="dv2-khoi dv2-nen" aria-labelledby="disc-v2-dung">
        <div className="wrap dv2-hep">
          <h2 id="disc-v2-dung">Trước khi bắt đầu</h2>
          <div className="dv2-hoi">
            <details>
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
                Không hỏi tên, không hỏi số điện thoại. Khi xem kết quả, câu trả lời cùng năm sinh và lớp của con được gửi tới máy chủ để chấm rồi bỏ, không lưu. Bài làm dở và kết quả chỉ nằm trong tab này, đóng tab là mất. Chỉ khi ba mẹ tự chọn lưu vào tài khoản mới cần số điện thoại. Xem{" "}
                <Link href="/chinh-sach-bao-mat">chính sách bảo mật</Link>.
              </p>
            </details>
          </div>
          <p className="dv2-nho">
            Đã lưu kết quả trước đó? <Link href="/kich-hoat?disc=1">Nhận kết quả bằng mã</Link>.
          </p>
        </div>
      </section>
    </div>
  );
}

/**
 * Trang giới thiệu DISC — BẢN THỬ V3 (Owner 18/12/2026: «làm thử trang DISC bằng V3 trước»). Cùng dữ liệu, cùng chữ với `LandingDiscV2`
 * (`../v2/landing.tsx`), chỉ đổi lớp trình bày sang hệ Public Site V3: token `--pub-*`, gốc `.pub3`, kiểu chữ `pub-t-*`, nút `Nut`,
 * đầu mục `TieuDeMuc`, khối kêu gọi `KeuGoi`, hỏi đáp theo markup của khối «Hỏi đáp» V3.
 *
 * Bật khi danh sách route V3 (`danhSachRouteV3`) GỌI TÊN `disc` (xem `app/(public)/disc/page.tsx`); `*` KHÔNG bật — bản thử không tự lan sang TEST khi
 * môi trường đang để `*`. Tắt ⇒ trang V2 như cũ.
 *
 * Hai phần GIỮ NGUYÊN của V2, đặt trong vỏ `.ggd2 .dv2-ld` để giữ đúng kiểu: màn kết quả minh hoạ (dùng chung biểu đồ của màn kết quả thật)
 * và khối bộ quà (đang ẩn theo `AN_LOI_HUA_QUA`). Server component.
 */
import type { ReactNode } from "react";
import Link from "next/link";
import { BookOpen, Bot, ChevronRight, Clock, HeartHandshake, MessageCircleHeart, Minus, Plus, User } from "lucide-react";
import "@/components/public/nap-token-v3";
import { LOP_PUB3 } from "@/components/public/v3/nen/goc";
import { Nut } from "@/components/public/v3/ui/nut";
import { TieuDeMuc } from "@/components/public/v3/ui/tieu-de-muc";
import { KeuGoi } from "@/components/public/v3/sections/chung/keu-goi";
import { LOP_GGD2 } from "@/components/public/goc-gia-dinh/v2/phong";
import type { KetQuaMinhHoa, NhomHienThi } from "@/lib/disc/ket-qua-cong-khai/kieu";
import { cauGiuBaiLam } from "../v2/giu-bai";
import { XemTruocKetQua } from "../v2/xem-truoc-ket-qua";
import { DoXemTrang } from "../v2/do-xem-trang";
import "@/app/(public)/pub-design/disc.css";
import "@/app/(public)/pub-design/disc-v2.css";
import "./disc-v3.css";

type PhanBai = { soCau: string; phut: string | null };

const NHAN_GIU_LAI = "Hơi mất thời gian một chút, nhưng rất đáng để hiểu con hơn.";

export function LandingDiscV3({
  moBai,
  nhom,
  soCau,
  phut,
  haiPhan = null,
  mau = null,
  khoiQua = null,
}: {
  moBai: boolean;
  nhom: readonly NhomHienThi[];
  soCau: string | null;
  phut: string | null;
  haiPhan?: { baMe: PhanBai; con: PhanBai } | null;
  mau?: KetQuaMinhHoa | null;
  khoiQua?: ReactNode;
}) {
  return (
    <div className={`${LOP_PUB3} dsc3`} data-pub3="disc">
      <DoXemTrang />

      {/* ── Đầu trang ─────────────────────────────────────────────────────────────────────────────────────────────── */}
      <section className="pub-khoi dsc3-dau">
        <div className="pub-khoi-trong dsc3-dau-luoi">
          <div className="dsc3-dau-chu">
            <nav aria-label="Đường dẫn">
              <ol className="pub-vun">
                <li className="pub-vun-muc pub-t-small">
                  <Link href="/">Trang chủ</Link>
                  <ChevronRight size={14} aria-hidden="true" />
                </li>
                <li className="pub-vun-muc pub-vun-muc--cuoi pub-t-small-sb">
                  <span aria-current="page">Khám phá DISC</span>
                </li>
              </ol>
            </nav>
            <p className="pub-t-eyebrow dsc3-nhan">DISC gia đình · ba mẹ và con cùng làm</p>
            <h1 className="pub-t-d1 dsc3-tieu-de">Ba mẹ có muốn hiểu con mình hơn không?</h1>
            <p className="pub-t-lead dsc3-mo">
              Mỗi gia đình sẽ có một bản hướng dẫn riêng để ba mẹ và con dễ hiểu nhau hơn, thương nhau hơn.{moBai ? " Hãy cùng con làm bài ngay nhé." : ""}
            </p>
            <ul className="pub-t-small-sb dsc3-diem" data-testid="disc-v3-thong-so">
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
            <div className="dsc3-nut" data-testid="disc-v3-bat-dau">
              {moBai ? (
                <Nut href="/disc/bat-dau" lon muiTen>
                  Cùng con làm bài ngay
                </Nut>
              ) : (
                <Nut lon disabled>
                  Cùng con làm bài
                </Nut>
              )}
            </div>
            {moBai ? <p className="pub-t-small dsc3-giu">{NHAN_GIU_LAI}</p> : <p className="pub-t-small dsc3-giu">Bài khám phá đang được hoàn thiện, sẽ mở sớm.</p>}
            <p className="pub-t-small dsc3-nhan-lai">
              Đã lưu kết quả trước đó? <Link href="/kich-hoat?disc=1">Nhận kết quả bằng mã</Link>
            </p>
          </div>

          {/* «Bản hướng dẫn của nhà mình»: mục lục khớp màn kết quả thật; không ảnh người, không số giả. */}
          <figure className="dsc3-so" aria-label="Minh hoạ bản hướng dẫn gia đình nhận được sau khi làm bài">
            <div className="dsc3-so-bia">
              <p className="pub-t-eyebrow dsc3-so-nhan">Minh hoạ</p>
              <p className="pub-t-h3 dsc3-so-ten">Bản hướng dẫn của nhà mình</p>
              <ol className="dsc3-so-muc pub-t-body-sb">
                <li>Con thuộc nhóm nào, mạnh ở đâu</li>
                <li>Ba/mẹ thuộc nhóm nào</li>
                <li>Chỗ ba mẹ và con khác nhịp, nếu có</li>
                <li>Câu nên nói, câu nên tránh</li>
                <li>Một việc làm được ngay tối nay</li>
              </ol>
            </div>
            <figcaption className="dsc3-nhom">
              <span className="pub-t-eyebrow">Bốn nhóm hành vi DISC</span>
              <ul>
                {nhom.map((n) => (
                  <li key={n.ma} className={`dsc3-nhom-${n.ma.toLowerCase()} pub-t-small-sb`}>
                    <b>{n.ma}</b>
                    {n.ten}
                  </li>
                ))}
              </ul>
            </figcaption>
          </figure>
        </div>
      </section>

      {/* ── Ba bước ───────────────────────────────────────────────────────────────────────────────────────────────── */}
      <section className="pub-khoi pub-khoi--vien dsc3-buoc" aria-labelledby="disc-v3-buoc">
        <div className="pub-khoi-trong dsc3-buoc-trong">
          <TieuDeMuc id="disc-v3-buoc" tieuDe={phut ? `Ba bước, khoảng ${phut} phút` : "Ba bước"} />
          <ol className="dsc3-buoc-ds">
            <li className="dsc3-the">
              <span className="dsc3-so-buoc" aria-hidden="true">01</span>
              <h3 className="pub-t-title">Chọn lớp của con, vào bài ngay</h3>
              <p className="pub-t-body">
                Chọn cách xưng hô rồi chọn lớp của con để có đúng bộ câu hỏi. Không cần số điện thoại hay email để làm bài và xem kết quả. Không hỏi tên con, không hỏi ngày tháng năm sinh.
              </p>
            </li>
            <li className="dsc3-the">
              <span className="dsc3-so-buoc" aria-hidden="true">02</span>
              <h3 className="pub-t-title">Ba/mẹ trả lời trước, rồi tới phần của con</h3>
              {haiPhan ? (
                <ol className="dsc3-hai-phan" aria-label="Bài chia 2 phần">
                  <li>
                    <b className="pub-t-small-sb">Phần 1: ba/mẹ</b>
                    <span className="pub-t-small">
                      {haiPhan.baMe.soCau} câu về chính mình{haiPhan.baMe.phut ? `, khoảng ${haiPhan.baMe.phut} phút` : ""}
                    </span>
                  </li>
                  <li>
                    <b className="pub-t-small-sb">Phần 2: con</b>
                    <span className="pub-t-small">
                      {haiPhan.con.soCau} câu{/[–-]/.test(haiPhan.con.soCau) ? ", tuỳ lớp" : ""}{haiPhan.con.phut ? `, khoảng ${haiPhan.con.phut} phút` : ""}
                    </span>
                  </li>
                </ol>
              ) : null}
              <p className="pub-t-body">Với bé mầm non và lớp 1–2, ba/mẹ quan sát và trả lời hộ theo những gì thường thấy ở bé.</p>
              {moBai && haiPhan ? <p className="pub-t-small dsc3-nghi">{cauGiuBaiLam()}</p> : null}
            </li>
            <li className="dsc3-the">
              <span className="dsc3-so-buoc" aria-hidden="true">03</span>
              <h3 className="pub-t-title">Nhận bản hướng dẫn của nhà mình</h3>
              <p className="pub-t-body">
                Kết quả hiện ngay sau câu cuối: Robot của con, nên nói với nhau thế nào cho thuận, và chỗ ba mẹ với con khác nhịp nếu có. Ba mẹ đọc cùng con. Hồ sơ Robot tính cách gửi qua email nếu ba mẹ muốn giữ lại.
              </p>
            </li>
          </ol>
        </div>
      </section>

      {khoiQua ? <div className={`${LOP_GGD2} dv2 dv2-ld dsc3-v2`}>{khoiQua}</div> : null}

      {/* ── Làm xong có gì + màn kết quả minh hoạ ─────────────────────────────────────────────────────────────────── */}
      <section className="pub-khoi pub-khoi--vien dsc3-nhan-duoc" aria-labelledby="disc-v3-nhan">
        <div className={`pub-khoi-trong${mau ? " dsc3-hai-cot" : ""}`}>
          <div className="dsc3-nhan-chu">
            <TieuDeMuc id="disc-v3-nhan" tieuDe="Làm xong, ba mẹ có gì trong tay" moTa="Một bản hướng dẫn nhỏ cho riêng nhà mình, để hiểu con hơn và thương nhau đúng cách hơn." />
            <ul className="dsc3-nhan-ds">
              <li>
                <span className="dsc3-nhan-hinh" aria-hidden="true">
                  <Bot size={22} />
                </span>
                <span>
                  <strong className="pub-t-title">Robot tính cách của con</strong>
                  <span className="pub-t-body dsc3-nhan-mo-ta">Cùng biểu đồ bốn xu hướng của đúng lượt làm này.</span>
                </span>
              </li>
              <li>
                <span className="dsc3-nhan-hinh" aria-hidden="true">
                  <MessageCircleHeart size={22} />
                </span>
                <span>
                  <strong className="pub-t-title">Nên nói với con thế nào cho thuận</strong>
                  <span className="pub-t-body dsc3-nhan-mo-ta">Câu nên nói, câu nên tránh, một việc làm được ngay tối nay.</span>
                </span>
              </li>
              <li>
                <span className="dsc3-nhan-hinh" aria-hidden="true">
                  <HeartHandshake size={22} />
                </span>
                <span>
                  <strong className="pub-t-title">Chỗ ba mẹ và con khác nhịp</strong>
                  <span className="pub-t-body dsc3-nhan-mo-ta">Khi hai hồ sơ có điểm vênh, để bớt hiểu lầm nhau.</span>
                </span>
              </li>
            </ul>
            {/* Ô mời làm bài đứng cạnh màn kết quả minh hoạ (Owner 18/12/2026: lấp khoảng trống cột trái). Số câu/phút đọc từ bộ câu đang dùng như đầu trang. */}
            {moBai ? (
              <div className="dsc3-moi" data-testid="disc-v3-moi-nhan">
                <p className="pub-t-h3 dsc3-moi-ten">Bản của nhà mình bắt đầu từ đây</p>
                <p className="pub-t-body dsc3-moi-mo">
                  {soCau && phut ? `Cả hai phần ${soCau} câu, khoảng ${phut} phút. ` : ""}Không cần đăng nhập, làm xong là xem kết quả ngay.
                </p>
                <Nut href="/disc/bat-dau" lon muiTen>
                  Cùng con làm bài ngay
                </Nut>
              </div>
            ) : null}
          </div>
          {mau ? (
            <div className={`${LOP_GGD2} dv2 dv2-ld dsc3-v2 dsc3-mau`}>
              <XemTruocKetQua mau={mau} />
            </div>
          ) : null}
        </div>
      </section>

      {/* ── Hỏi đáp (markup + lớp của khối «Hỏi đáp» V3; viết tay để giữ liên kết chính sách bảo mật trong câu trả lời) ── */}
      <section className="pub-khoi pub-khoi--vien pub-hoi-dap dsc3-hoi-dap" aria-labelledby="disc-v3-hoi">
        <div className="pub-khoi-trong">
          <TieuDeMuc id="disc-v3-hoi" tieuDe="Về DISC và bài làm" />
          <div className="pub-hoi-dap-ds">
            {[
              {
                hoi: "Đây có phải bài kiểm tra tâm lý không?",
                dap: "Không. DISC mô tả xu hướng hành vi, không chẩn đoán tâm lý, không đo thông minh hay năng lực, không dán nhãn con. Bộ câu hỏi do SATA ROBO biên soạn theo mô hình DISC và chưa được chuẩn hoá trên dữ liệu người Việt.",
              },
              {
                hoi: "Con còn nhỏ thì làm thế nào?",
                dap: "Với bé mầm non và lớp 1–2, ba/mẹ quan sát và trả lời hộ theo những gì thường thấy ở bé. Từ lớp 3, con tự làm phần của mình.",
              },
            ].map((c, i) => (
              <details key={c.hoi} className="pub-hoi-dap-muc" open={i === 0}>
                <summary className="pub-hoi-dap-hoi pub-t-title">
                  <span>{c.hoi}</span>
                  <Plus className="pub-hoi-dap-mo" size={22} aria-hidden="true" />
                  <Minus className="pub-hoi-dap-dong" size={22} aria-hidden="true" />
                </summary>
                <p className="pub-hoi-dap-dap pub-t-body">{c.dap}</p>
              </details>
            ))}
            <details className="pub-hoi-dap-muc">
              <summary className="pub-hoi-dap-hoi pub-t-title">
                <span>Dữ liệu của gia đình đi đâu?</span>
                <Plus className="pub-hoi-dap-mo" size={22} aria-hidden="true" />
                <Minus className="pub-hoi-dap-dong" size={22} aria-hidden="true" />
              </summary>
              <p className="pub-hoi-dap-dap pub-t-body">
                Không hỏi tên con, không hỏi năm sinh. Khi xem kết quả, câu trả lời cùng lớp của con được gửi tới máy chủ để chấm rồi bỏ, không lưu. Sau kết quả, nếu ba mẹ muốn nhận hồ sơ qua email hay bộ quà thì mới để lại số điện thoại; khi ba mẹ gửi hồ sơ về email, bài làm được lưu để tạo hồ sơ. Bài làm dở và kết quả chỉ nằm trong tab này, đóng tab là mất. Xem{" "}
                <Link href="/chinh-sach-bao-mat">chính sách bảo mật</Link>.
              </p>
            </details>
          </div>
        </div>
      </section>

      {/* ── Kêu gọi cuối trang (khối «Kêu gọi» V3, biến thể gọn): đọc tới cuối là có nút làm bài, không phải cuộn lên. ── */}
      {moBai ? (
        <KeuGoi
          props={{
            bienThe: "gon",
            tieuDe: "Cùng con làm bài ngay hôm nay",
            moTa: phut ? `Khoảng ${phut} phút cho cả hai phần. ${NHAN_GIU_LAI}` : NHAN_GIU_LAI,
            hanhDong: [{ nhan: "Cùng con làm bài ngay", href: "/disc/bat-dau", kieu: "chinh" }],
          }}
        />
      ) : null}
    </div>
  );
}

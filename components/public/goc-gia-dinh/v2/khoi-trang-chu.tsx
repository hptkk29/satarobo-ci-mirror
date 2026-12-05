/**
 * Đoạn «Góc gia đình» trên trang chủ (Figma 227:207655 · 227:226040 · 227:228910). Chỉ dựng khi cờ V2 bật (`app/(public)/page.tsx` quyết).
 * 🔴 Trang chủ là ISR: khối này CHỈ dùng dữ liệu công khai (cờ được truyền vào + tên Robot trong cấu hình engine). Không đọc cookie /
 * header / DB — đọc là trang chủ thành trang động. Không có lời mời quà hay học thử.
 * Số câu và thời lượng bài DISC trong bản vẽ là chữ mẫu ⇒ không in ở đây (màn giới thiệu DISC đọc số thật từ động cơ).
 */
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { nhomHienThi } from "@/lib/disc/ket-qua-cong-khai/cham";
import { THU_TU_NHOM } from "@/components/public/disc/v2/robot";
import type { CoCongThongTin } from "@/lib/cong-thong-tin/nav";
import type { MaNhom } from "@/lib/disc/ket-qua-cong-khai/kieu";
import { LOP_GGD2 } from "./phong";
import { BonRobot, KeSach, ThuocDo } from "./hinh-loi-vao";
import "@/app/(public)/pub-design/ggd2-loi-vao.css";

export function KhoiGocGiaDinhTrangChu({ disc, co }: { disc: boolean; co: CoCongThongTin }) {
  if (!disc && !co.sucKhoe && !co.tuSach) return null;
  const tenRobot = disc ? (Object.fromEntries(THU_TU_NHOM.map((m) => [m, nhomHienThi(m).nhanVat])) as Record<MaNhom, string>) : undefined;
  const soPhu = Number(co.sucKhoe) + Number(co.tuSach);
  return (
    <section className={`g2-tc ${LOP_GGD2}`} aria-labelledby="g2-tc-t">
      <div className="g2-tc-trong">
        <div className="g2-tc-dau">
          <div>
            <p className="g2-eyebrow g2-tc-nhan">Góc gia đình</p>
            <h2 id="g2-tc-t" className="g2-d1 g2-tc-tieu-de">
              Mỗi ngày <br />
              hiểu con hơn.
            </h2>
          </div>
          <div className="g2-tc-dan">
            <p className="g2-body-l">Khám phá những điều thú vị về tính cách, sự phát triển và thế giới học tập của con.</p>
            <Link className="g2-lk-mui" href="/goc-gia-dinh">
              Vào Góc gia đình <ArrowRight size={16} strokeWidth={1.8} aria-hidden="true" />
            </Link>
          </div>
        </div>

        <div className={`g2-tc-luoi${disc && soPhu > 0 ? "" : " mot"}`}>
          {disc ? (
            <article className="g2-the-disc">
              <p className="g2-small-sb g2-the-nhan">Khám phá DISC · ba mẹ và con cùng làm</p>
              <h3 className="g2-d2">
                Con sẽ là Robot <br />
                tính cách nào?
              </h3>
              <p className="g2-body g2-the-mo">Ba mẹ và con cùng trả lời, rồi gặp nhân vật Robot mang tính cách của con, kèm báo cáo để đọc cùng nhau.</p>
              <Link className="g2-nut g2-nut--cta g2-the-lk" href="/disc">
                Khám phá Robot của con
              </Link>
              <BonRobot ten={tenRobot} vtKhu="trang-chu/goc-gia-dinh" />
            </article>
          ) : null}
          {soPhu > 0 ? (
            <div className="g2-tc-phu">
              {co.sucKhoe ? (
                <article className="g2-the-sk">
                  <span className="g2-the-hinh">
                    <img src="/portal/sticker/tim.webp" alt="" loading="lazy" />
                  </span>
                  <ThuocDo />
                  <div className="g2-the-chu">
                    <p className="g2-small-sb g2-the-nhan">Sức khỏe cả nhà</p>
                    <h3 className="g2-h3">
                      Cùng con lớn lên <br />
                      khỏe mạnh.
                    </h3>
                    <p className="g2-small">Khảo sát ngắn cho từng thành viên, có gợi ý ăn, ngủ, vận động theo độ tuổi.</p>
                    <Link className="g2-lk-mui g2-the-lk" href="/suc-khoe">
                      Xem công cụ sức khỏe <ArrowRight size={18} strokeWidth={1.8} aria-hidden="true" />
                    </Link>
                  </div>
                </article>
              ) : null}
              {co.tuSach ? (
                <article className="g2-the-ts">
                  <div className="g2-the-chu">
                    <p className="g2-small-sb g2-the-nhan">Tủ sách gia đình</p>
                    <h3 className="g2-h3">
                      Mở sách, mở cả một <br />
                      thế giới khám phá.
                    </h3>
                    <p className="g2-small">Sách chọn lọc cho ba mẹ và con, cùng kho khám phá và trò chơi tư duy.</p>
                    <Link className="g2-lk-mui g2-the-lk" href="/tu-sach">
                      Vào tủ sách <ArrowRight size={18} strokeWidth={1.8} aria-hidden="true" />
                    </Link>
                  </div>
                  <KeSach />
                </article>
              ) : null}
            </div>
          ) : null}
        </div>

        <p className="g2-caption g2-tc-chan">
          <Check size={16} strokeWidth={2} aria-hidden="true" /> Miễn phí · Không cần đăng nhập · Mỗi công cụ dùng riêng, không bắt buộc làm cả ba.
        </p>
      </div>
    </section>
  );
}

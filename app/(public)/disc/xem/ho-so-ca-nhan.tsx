"use client";

import { KetQuaV2 } from "@/components/public/disc/v2/ket-qua";
import { NutXemBoQuaKhac } from "@/components/public/goc-gia-dinh/niem-vui-tiep-theo";
import { LOP_GGD2 } from "@/components/public/goc-gia-dinh/v2/phong";
import type { KetQuaCongKhai } from "@/lib/disc/ket-qua-cong-khai/kieu";

/**
 * Bọc `KetQuaV2` (chỉ ĐỌC) cho trang hồ sơ mở từ email (`/disc/xem#token`) — đường A của hồ sơ DISC ĐẦY ĐỦ (Owner 02/12, hotfix P0).
 * Hotfix P0 02/12: KHÔNG còn nút In/PDF hay xuất báo cáo; trang chỉ để XEM hồ sơ qua liên kết bảo mật.
 * Cuối trang: chữ thống nhất Public Site + email (W5) «Niềm vui chưa dừng lại ở đây!» + CTA «Xem các bộ quà khác» → `/goc-gia-dinh`
 * ([ĐẢO HF5 §3, Owner 19/12/2026] không còn vào Cổng PH — khách chưa có tài khoản bị đá ra form đăng nhập).
 */
export function HoSoCaNhan({ ketQua }: { ketQua: KetQuaCongKhai }) {
  return (
    <main className="wrap sec" style={{ paddingTop: 24, paddingBottom: 64 }}>
      {/* Cùng lớp gốc như hành trình làm bài (`hanh-trinh-v2`): `LOP_GGD2` nạp token/phông `g2-*`, `dv2-hanh` + `dv2-khung` là chỗ luật CSS của `KetQuaV2` bám vào. */}
      <div className={`${LOP_GGD2} dv2-hanh`} data-testid="disc-ho-so-goc">
        <div className="dv2-khung">
          <p className="dj-note" style={{ margin: "0 0 16px" }}>
            Hồ sơ này chỉ dành cho gia đình mình — ba mẹ vui lòng không chia sẻ liên kết.
          </p>
          <KetQuaV2 ketQua={ketQua} />
          <section className="dv2-khu-qua dv2-niem-vui" aria-labelledby="dv2-niem-vui-td" data-testid="khoi-kham-pha-qua">
            <h2 id="dv2-niem-vui-td" className="g2-title-l">
              Niềm vui chưa dừng lại ở đây!
            </h2>
            <p className="g2-body">Rất nhiều món quà khác đang đợi gia đình mình tại Sata Robo.</p>
            <NutXemBoQuaKhac />
          </section>
        </div>
      </div>
    </main>
  );
}

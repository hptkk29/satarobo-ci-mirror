/**
 * «Robot con sẽ lắp» (Figma «SR/Robot Gallery»): tab theo bộ (Alpha / Beta / Intel) → câu mô tả bộ + lưới mô hình (ảnh vuông 404 trên nền `image-bg`,
 * tên + kỹ năng + «Lắp thử»). Dữ liệu là `BO_ROBOT` của repo (binding). «Lắp thử» dẫn tới đặt buổi học thử (popup «Đăng ký lắp thử» của Figma chưa dựng — xem PR).
 */
import { PubAnh } from "@/components/public/pub-design/pub-anh";
import type { BoRobotDto } from "@/lib/public-site/bindings/trang-chu";
import { DuongDan } from "../../../ui/duong-dan";
import { TabChon } from "../../../ui/tab-chon";
import { TieuDeMuc } from "../../../ui/tieu-de-muc";
import { vtRobot } from "@/lib/pub-anh/vi-tri-khoa";

export type RobotProps = { tieuDe: string; moTa: string; nhanLapThu: string; hrefLapThu: string };

export function Robot({ props, data }: { props: RobotProps; data: Readonly<Record<string, unknown>> }) {
  const bo = (data["trang-chu.bo-robot"] as BoRobotDto[] | undefined) ?? [];
  if (bo.length === 0) return null;
  return (
    <section className="pub-sec pub-rb" id="robot">
      <div className="pub-sec-trong pub-rb-trong">
        <TieuDeMuc tieuDe={props.tieuDe} moTa={props.moTa} />
        <div className="pub-rb-bo">
          <TabChon nhan={bo.map((b) => b.nhanTab)} ten="bo-robot">
            {bo.map((b) => (
              <div key={b.id} className="pub-rb-bang">
                <div className="pub-rb-gioi-thieu">
                  <p className="pub-t-small-sb pub-rb-phu">{b.phu}</p>
                  <p className="pub-t-body pub-rb-mo-ta">{b.moTa}</p>
                </div>
                <ul className="pub-rb-luoi">
                  {b.moHinh.map((m) => (
                    <li key={m.ten} className="pub-rb-the">
                      <div className="pub-rb-khung">
                        <PubAnh id={m.anh} vt={vtRobot(b.id, m.ten)} alt={`Mô hình ${m.ten} của bộ ${b.nhanTab}`} sizes="(max-width: 639px) 167px, (max-width: 1023px) 236px, 348px" className="pub-rb-anh" />
                      </div>
                      <div className="pub-rb-chu">
                        <div className="pub-rb-ten-nhom">
                          <p className="pub-t-title pub-rb-ten">{m.ten}</p>
                          <p className="pub-t-small pub-rb-ky-nang">{m.kyNang}</p>
                        </div>
                        <DuongDan href={props.hrefLapThu} className="pub-rb-lap-thu pub-t-small-sb" aria-label={`${props.nhanLapThu} ${m.ten}`} data-pub3-lap-thu={m.ten} data-pub3-bo={b.nhanTab}>
                          {props.nhanLapThu}
                        </DuongDan>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </TabChon>
        </div>
      </div>
    </section>
  );
}

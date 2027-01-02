/**
 * «Ba mẹ thường hỏi» (Figma Hỏi đáp): cột trái (tiêu đề, dòng gọi tư vấn, ảnh, mời đặt lịch + hai nút), cột phải là danh sách câu hỏi.
 * Câu hỏi/đáp là dữ liệu của binding (số liệu học thử, học phí lấy từ repo — thiếu giá thì KHÔNG nêu số). Dùng `<details>` như khối chung «Hỏi đáp»
 * (không cần JS, câu đầu mở sẵn); lớp CSS dùng lại `pub-hoi-dap-*` của `sections/chung`.
 */
import { Minus, Plus } from "lucide-react";
import { PubAnh } from "@/components/public/pub-design/pub-anh";
import type { AnhRef } from "@/lib/public-site/kieu";
import type { CauHoiDto, DuLieuLienHeDto } from "@/lib/public-site/bindings/trang-chu";
import { Nut } from "../../../ui/nut";

export type HoiDapTrangChuProps = {
  tieuDe: string;
  moiTieuDe: string;
  moiMoTa: string;
  anh: AnhRef;
  anhAlt: string;
  hanhDongDatLich: { nhan: string; href: string };
  nhanZalo: string;
};

export function HoiDapTrangChu({ props, data }: { props: HoiDapTrangChuProps; data: Readonly<Record<string, unknown>> }) {
  const cauHoi = (data["trang-chu.hoi-dap"] as CauHoiDto[] | undefined) ?? [];
  const lienHe = data["trang-chu.co-so"] as DuLieuLienHeDto | undefined;
  if (cauHoi.length === 0) return null;
  return (
    <section className="pub-sec pub-hdt" id="hoi-dap">
      <div className="pub-sec-trong pub-hdt-trong">
        <div className="pub-hdt-trai">
          <h2 className="pub-t-d2">{props.tieuDe}</h2>
          {lienHe ? (
            <p className="pub-t-body pub-hdt-goi">
              Câu khác thì gọi {lienHe.sdtHien}, {lienHe.gio}.
            </p>
          ) : null}
          <div className="pub-hdt-moi">
            {props.anh.loai === "thiet-ke" ? (
              <div className="pub-hdt-anh">
                <PubAnh id={props.anh.id} vt={props.anh.vt} alt={props.anhAlt} sizes="(max-width: 639px) 350px, (max-width: 1023px) 320px, 400px" className="pub-hdt-anh-img" />
              </div>
            ) : null}
            <h3 className="pub-t-h3 pub-hdt-moi-tieu-de">{props.moiTieuDe}</h3>
            <p className="pub-t-small pub-hdt-moi-mo-ta">{props.moiMoTa}</p>
            <div className="pub-hdt-hanh-dong">
              <Nut href={props.hanhDongDatLich.href} kieu="chinh">
                {props.hanhDongDatLich.nhan}
              </Nut>
              {lienHe ? (
                <Nut href={lienHe.zalo} kieu="phu">
                  {props.nhanZalo}
                </Nut>
              ) : null}
            </div>
          </div>
        </div>
        <div className="pub-hoi-dap-ds pub-hdt-ds">
          {cauHoi.map((c, i) => (
            <details key={c.hoi} className="pub-hoi-dap-muc" open={i === 0}>
              <summary className="pub-hoi-dap-hoi pub-t-title">
                <span>{c.hoi}</span>
                <Plus className="pub-hoi-dap-mo" size={22} aria-hidden="true" />
                <Minus className="pub-hoi-dap-dong" size={22} aria-hidden="true" />
              </summary>
              <p className="pub-hoi-dap-dap pub-t-body">{c.dap}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

/**
 * Khối «bộ quà» trên trang giới thiệu DISC V2 (Figma 227:208538): CHỈ giới thiệu, không form, không nút nhận — lời mời thật vẫn nằm sau kết quả.
 *
 * Bố cục DÁN nhiều tài liệu như khung vẽ, nhưng mọi mảnh đều là thứ có thật: ảnh xem trước tĩnh chụp từ chính món quà, bìa chữ cho Hồ sơ
 * (món không có ảnh xem trước), sticker thương hiệu. Mảnh chỉ hiện khi món của nó đang được MỜI. Không dựng hồ sơ có tên / điểm / ngày giả,
 * không đưa thành phần món quà vào trang công khai. Phần dán chỉ để nhìn; tên và quy mô từng món đọc được ở danh sách bên dưới.
 */
import Image from "next/image";
import { Check } from "lucide-react";
import { BiaChu } from "@/components/public/goc-gia-dinh/v2/mon-qua";
import type { BoQua } from "@/lib/goc-gia-dinh/hop-dong";
import { duongDanAnhXemTruoc, KICH_XEM_TRUOC, MON_CO_ANH_XEM_TRUOC } from "@/lib/goc-gia-dinh/xem-truoc";

/** Mảnh dán dùng ảnh xem trước: món → chỗ đứng trong khung (lớp CSS). */
const MANH_ANH: ReadonlyArray<readonly [string, string]> = [
  ["cam-nang", "m-trang-1"],
  ["14-thu-thach", "m-trang-2"],
  ["the-suu-tam", "m-the"],
  ["hinh-nen", "m-may"],
];
/** Sticker thương hiệu đi cùng món «Hình nền và sticker». */
const STICKER_DAN: ReadonlyArray<readonly [string, string]> = [
  ["chao.webp", "m-dan-1"],
  ["tim.webp", "m-dan-2"],
];

export function KhoiQuaLandingDisc({ boQua }: { boQua: BoQua }) {
  const mon = (id: string) => boQua.mon.find((m) => m.id === id);
  const coAnh = MON_CO_ANH_XEM_TRUOC[boQua.nguon];
  const hoSo = mon("ho-so-robot");
  return (
    <section className="dv2-muc-trang dv2-nen-qua" aria-labelledby="disc-v2-qua" data-testid="disc-v2-khoi-qua">
      <div className="dv2-khung-ld">
        <div className="dv2-qua-chu">
          <p className="g2-eyebrow dv2-mat">Sau khi xem kết quả</p>
          <h2 id="disc-v2-qua" className="g2-d2 dv2-hoa">{boQua.loiMoi?.tieuDe ?? "Ba mẹ có thể nhận thêm một bộ quà"}</h2>
          <p>{boQua.loiMoi?.moTa ?? boQua.moTa}</p>
          <p className="dv2-qua-rao">
            <Check aria-hidden="true" size={16} />
            Quà là phần thêm. Kết quả của con xem được đầy đủ ngay sau câu cuối, không cần để lại thông tin.
          </p>
        </div>
        <div className="dv2-bocuc-dan" aria-hidden="true" data-testid="disc-v2-qua-dan">
          {hoSo ? (
            <div className="dv2-dan-manh m-bia">
              <BiaChu bo={boQua.nguon} dau="Sata Robo" ten={hoSo.ten} hinh="/portal/sticker/chao.webp" />
            </div>
          ) : null}
          {MANH_ANH.filter(([id]) => mon(id) && coAnh.includes(id)).map(([id, cho]) => (
            <div key={id} className={`dv2-dan-manh ${cho}`}>
              <Image src={duongDanAnhXemTruoc(boQua.nguon, id)} width={KICH_XEM_TRUOC.rong} height={KICH_XEM_TRUOC.cao} alt="" sizes="(max-width: 860px) 34vw, 240px" />
            </div>
          ))}
          {mon("hinh-nen")
            ? STICKER_DAN.map(([tep, cho]) => (
                <div key={tep} className={`dv2-dan-manh dv2-dan-dan ${cho}`}>
                  <Image src={`/portal/sticker/${tep}`} width={96} height={96} alt="" sizes="96px" />
                </div>
              ))
            : null}
        </div>
        <ul className="dv2-qua-mon" aria-label="Các món trong bộ quà">
          {boQua.mon.map((m) => (
            <li key={m.id}>
              <b>{m.ten}</b>
              <span>{m.quyMo}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

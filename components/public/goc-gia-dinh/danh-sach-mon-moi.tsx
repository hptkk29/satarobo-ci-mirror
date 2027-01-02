/**
 * Danh sách ĐỦ món ở cột trái trang «Nhận quà» (Figma 227:223389).
 * 🔴 Người xem CHƯA có thẻ: chỉ tên, cách dùng, quy mô và ảnh xem trước TĨNH (hoặc bìa chữ). Không dựng component quà — làm vậy là gửi
 * nội dung sau cổng nhận quà xuống JS công khai (cùng luật với `lib/goc-gia-dinh/xem-truoc.ts`).
 */
import type { BoQua } from "@/lib/goc-gia-dinh/hop-dong";
import { CACH_DUNG } from "./cach-dung";
import { anhNhoCuaMon } from "./mon-bat-dau";
import { BiaChu } from "./v2/mon-qua";

export function DanhSachMonMoi({ boQua }: { boQua: BoQua }) {
  return (
    <ul className="ggd-p-mon" aria-label="Các món trong bộ quà">
      {boQua.mon.map((m) => {
        const anh = anhNhoCuaMon(boQua.nguon, m.id);
        return (
          <li key={m.id}>
            <span className="ggd-p-mon-bia" aria-hidden="true">
              {anh ? (
                // Tệp tĩnh nhỏ có chủ đích (xem trước, không dùng thay món quà) ⇒ phục vụ nguyên, không qua bộ tối ưu ảnh.
                <img src={anh.src} alt="" width={anh.rong} height={anh.cao} loading="lazy" />
              ) : (
                <BiaChu bo={boQua.nguon} dau="Sata Robo" ten={m.ten} />
              )}
            </span>
            <span className="ggd-p-mon-chu">
              <b>{m.ten}</b>
              <small>
                {CACH_DUNG[m.loai]} · {m.quyMo}
              </small>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

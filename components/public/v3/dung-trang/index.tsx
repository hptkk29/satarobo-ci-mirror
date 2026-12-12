import "server-only";

/**
 * PS-v3 — vẽ một trang đã cấu hình (ADR-PS-02 D-02, D-04, §3.2 dòng 4). Server Component.
 *
 * Gom khoá binding của mọi khối được vẽ → khử trùng → MỘT `Promise.all` → mỗi khối nhận đúng dữ liệu của khoá nó khai.
 * Không có bảng loader toàn cục (D-03): trang đưa bản đồ `khoá → loader` vào qua `nap`.
 * Hành vi khi rỗng / lỗi thuộc về từng binding; ở đây lỗi của loader đi thẳng ra ngoài.
 */
import type { ReactNode } from "react";
import { timLoiPropsJson, type DinhNghiaTrang, type DuLieuKhoi, type KhoiTrongVung } from "@/lib/public-site/kieu";
import { layNguCanhSite, type NguCanhSite } from "@/lib/public-site/site";
import { LOP_PUB3 } from "../nen/goc";

/**
 * HỢP ĐỒNG: lỗi của loader đi thẳng ra ngoài và DungTrang NÉM CẢ TRANG (không bắt từng khối). Vì vậy binding phải TỰ bắt lỗi nguồn
 * và trả DTO dự phòng (rỗng / «chưa có dữ liệu») để khối tự hiện trạng thái rỗng; chỉ ném khi lỗi lập trình.
 */
export type NapBinding = (site: NguCanhSite) => Promise<unknown>;
export type BangNapBinding = Readonly<Record<string, NapBinding>>;

/** Kiểm lại ngay trước khi vẽ: chặn trang tự dựng (không qua `dinhNghiaTrang`) và props bị sửa SAU `dung()`. */
function kiemLaiProps({ khoi, props }: KhoiTrongVung): unknown {
  const kq = khoi.props.safeParse(props);
  if (!kq.success) throw new Error(`DungTrang: props của khối «${khoi.key}» không còn hợp lệ`);
  const loi = timLoiPropsJson(kq.data);
  if (loi) throw new Error(`DungTrang: khối «${khoi.key}»: ${loi}`);
  return kq.data;
}

export async function DungTrang({ trang, nap = {} }: { trang: DinhNghiaTrang; nap?: BangNapBinding }): Promise<ReactNode> {
  // Cờ đọc đúng MỘT lần cho mỗi mục; khối bị cờ tắt thì không vẽ và không nạp binding.
  const muc = trang.zones.main
    .filter(({ khoi }) => khoi.yeuCau === null || khoi.yeuCau())
    .map((m) => ({ khoi: m.khoi, props: kiemLaiProps(m) }));

  const khoa = [...new Set(muc.flatMap((m) => m.khoi.bindings))];
  const thieu = khoa.filter((k) => !Object.hasOwn(nap, k));
  if (thieu.length > 0) throw new Error(`DungTrang «${trang.key}»: thiếu loader cho binding ${thieu.join(", ")}`);

  const site = layNguCanhSite();
  const ketQua = await Promise.all(khoa.map((k) => nap[k]!(site)));
  const duLieu = new Map(khoa.map((k, i) => [k, ketQua[i]]));

  return (
    <div className={LOP_PUB3} data-pub3={trang.key}>
      {muc.map(({ khoi, props }, i) => {
        const Khoi = khoi.Component as (dauVao: { props: unknown; data: DuLieuKhoi }) => ReactNode;
        const data: DuLieuKhoi = Object.fromEntries(khoi.bindings.map((k) => [k, duLieu.get(k)]));
        return (
          <div key={`${khoi.key}-${i}`} data-pub3-khoi={khoi.key}>
            <Khoi props={props} data={data} />
          </div>
        );
      })}
    </div>
  );
}

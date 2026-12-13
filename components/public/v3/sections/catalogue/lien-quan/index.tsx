/** «Học tiếp sau …» (Figma): tối đa 4 thẻ khoá khác, theo thứ tự `displayOrder` của admin (không đoán «liên quan» bằng điểm). Nguồn là danh sách công khai đã nạp cho trang. */
import type { KetQua } from "@/lib/public-site/bindings/khoa-online";
import { The } from "../../../ui/the";
import type { TheLoc } from "../../../ui/loc-the";

export type LienQuanProps = { tieuDe: string; loaiTru: string; toiDa: number };

export function LienQuan({ props, data }: { props: LienQuanProps; data: Readonly<Record<string, unknown>> }) {
  const kq = data["catalogue.danh-sach"] as KetQua<TheLoc[]> | undefined;
  if (!kq || kq.trangThai !== "ok") return null;
  const ds = kq.du.filter((t) => t.id !== props.loaiTru).slice(0, props.toiDa);
  if (ds.length === 0) return null;
  return (
    <section className="pub-sec pub-lq">
      <div className="pub-sec-trong">
        <h2 className="pub-t-d2 pub-lq-tieu-de">{props.tieuDe}</h2>
        <ul className="pub-lq-ds">
          {ds.map((t) => (
            <li key={t.id}>
              <The href={t.href} tieuDe={t.ten} moTa={t.meta} nhan={t.nhan ?? undefined} gia={t.gia ? t.gia.hien : t.nhanKhongGia} giaPhu={t.gia?.goc ?? undefined} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/**
 * Một văn bản pháp lý (Figma «Chính sách · Thanh toán»): khung + mục lục «Nội dung» + từng mục `## N. Tiêu đề` (đầu mục có số) + thân Markdown.
 * Chữ pháp lý đi NGUYÊN VĂN từ binding; thiếu tệp ⇒ dòng «đang cập nhật» (không bịa chữ).
 */
import { vanBanPhapLyDto } from "@/lib/public-site/bindings/phap-ly-dto";
import { KhungPhapLyV3 } from "../khung";
import { VanBanMarkdown } from "../markdown";

export function VanBan({ props, data }: { props: { tieuDe: string }; data: Readonly<Record<string, unknown>> }) {
  const d = vanBanPhapLyDto.parse(data["phap-ly.van-ban"]);
  return (
    <KhungPhapLyV3 khung={d.khung} laMucLuc={false} tieuDe={props.tieuDe} moTa={d.moTa} ngayCapNhat={d.ngayCapNhat}>
      {d.coNoiDung ? null : <p className="pub-pl-doan pub-t-body-l">Nội dung văn bản đang được cập nhật.</p>}
      {d.mucLuc.length > 0 ? (
        <nav className="pub-pl-muc-luc" aria-label="Mục lục">
          <p className="pub-pl-muc-luc-tieu pub-t-label">Nội dung</p>
          <ol className="pub-pl-muc-luc-ds pub-t-small">
            {d.mucLuc.map((m) => (
              <li key={m.neo}>
                <a href={`#${m.neo}`}>{m.nhan}</a>
              </li>
            ))}
          </ol>
        </nav>
      ) : null}
      {d.danNhap.trim() ? (
        <div className="pub-pl-sec">
          <VanBanMarkdown noiDung={d.danNhap} />
        </div>
      ) : null}
      {d.muc.map((m) => (
        <section key={m.neo} className="pub-pl-sec">
          <h2 id={m.neo} className="pub-pl-h2 pub-t-h2">
            {m.so !== null ? <span className="pub-pl-so">{String(m.so).padStart(2, "0")}</span> : null}
            {m.tieu}
          </h2>
          <VanBanMarkdown noiDung={m.markdown} />
        </section>
      ))}
    </KhungPhapLyV3>
  );
}

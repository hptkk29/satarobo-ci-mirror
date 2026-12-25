/**
 * «NỘI DUNG KHOÁ · n BÀI» (Figma Khoá online · chi tiết): danh sách bài theo chương — tên, loại, thời lượng; bài «học thử miễn phí» có nhãn + liên kết, bài còn lại ghi «Sau khi mua».
 * Dữ liệu từ nguồn công khai: KHÔNG có thân bài trả phí / khoá media (bất biến của `danh-muc-cong-khai.ts`).
 */
import { Lock, PlayCircle } from "lucide-react";
import type { ChiTietKhoaOnlineDto, KetQua } from "@/lib/public-site/bindings/khoa-online";
import { DuongDan } from "../../../ui/duong-dan";

export type NoiDungKhoaProps = { tieuDe: string; nhanHocThu: string; nhanSauKhiMua: string; nhanBai: string };

const NHAN_LOAI: Record<string, string> = { VIDEO: "Video", READ: "Bài đọc", QUIZ: "Câu hỏi", ASSESSMENT: "Bài kiểm tra", SUBMISSION: "Bài nộp" };

export function NoiDungKhoa({ props, data }: { props: NoiDungKhoaProps; data: Readonly<Record<string, unknown>> }) {
  const kq = data["catalogue.chi-tiet"] as KetQua<ChiTietKhoaOnlineDto> | undefined;
  if (!kq || kq.trangThai !== "ok" || kq.du.soBai === 0) return null;
  const k = kq.du;
  let so = 0;
  return (
    <section className="pub-sec pub-ndk" id="noi-dung">
      <div className="pub-sec-trong">
        <h2 className="pub-t-d2 pub-ndk-tieu-de">
          {props.tieuDe} · {k.soBai} {props.nhanBai}
        </h2>
        {k.thoiLuong ? <p className="pub-t-body pub-ndk-tong">Tổng thời lượng: {k.thoiLuong}.</p> : null}
        {k.chuong.map((ch) => (
          <div key={ch.ten} className="pub-ndk-chuong">
            <h3 className="pub-t-title-l pub-ndk-chuong-ten">{ch.ten}</h3>
            <ol className="pub-ndk-ds">
              {ch.bai.map((b) => {
                so += 1;
                return (
                  <li key={b.stableId} className="pub-ndk-bai">
                    <span className="pub-ndk-so pub-t-small-sb">{String(so).padStart(2, "0")}</span>
                    <span className="pub-ndk-ten pub-t-body-sb">{b.ten}</span>
                    <span className="pub-ndk-phu pub-t-caption">
                      {NHAN_LOAI[b.loai] ?? b.loai}
                      {b.thoiLuong ? ` · ${b.thoiLuong}` : ""}
                    </span>
                    {b.hocThu ? (
                      <DuongDan href={`/khoa-online/${k.slug}/hoc-thu`} className="pub-ndk-nhan pub-ndk-nhan--mo pub-t-small-sb">
                        <PlayCircle size={16} aria-hidden="true" />
                        {props.nhanHocThu}
                      </DuongDan>
                    ) : (
                      <span className="pub-ndk-nhan pub-t-small">
                        <Lock size={16} aria-hidden="true" />
                        {props.nhanSauKhiMua}
                      </span>
                    )}
                  </li>
                );
              })}
            </ol>
          </div>
        ))}
      </div>
    </section>
  );
}

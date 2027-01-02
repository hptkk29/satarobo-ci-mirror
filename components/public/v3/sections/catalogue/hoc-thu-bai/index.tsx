/**
 * Học thử bài 1 (Figma «Khoá online · học thử bài 1» + trạng thái «Chưa phát», «Bài bị khoá», «Lỗi phát»).
 *  - Bài ĐỌC: hiện thân bài (chữ thuần, giữ xuống đoạn) — không HTML, không khoá media.
 *  - Bài VIDEO: `src` có (cờ video học thử công khai BẬT + bài phát được — Owner 24/12/2026) ⇒ trình phát `<video>` trỏ route công khai
 *    (route 302 sang URL ký ngắn hạn; HTML không chứa vé/khoá media). `src` null ⇒ trạng thái «Chưa phát được», KHÔNG có nguồn phát.
 *  - Bài không học thử / khoá không công khai: route trả 404 (nguồn trả `null` — không lộ bài trả phí có tồn tại).
 *  - Lỗi đọc nguồn: «Lỗi phát» + thử lại.
 * Bài khác của khoá hiện ở cột bên với nhãn «Sau khi mua» (khoá), không có liên kết tới nội dung trả phí.
 */
import { Lock, TriangleAlert, VideoOff } from "lucide-react";
import type { BaiHocThuDto, ChiTietKhoaOnlineDto, KetQua } from "@/lib/public-site/bindings/khoa-online";
import { Nut } from "../../../ui/nut";

export type HocThuBaiProps = { nhanVeKhoa: string; nhanTuVan: string; thongBaoVideo: string; thongBaoLoi: string; nhanSauKhiMua: string };

export function HocThuBai({ props, data }: { props: HocThuBaiProps; data: Readonly<Record<string, unknown>> }) {
  const khoa = data["catalogue.chi-tiet"] as KetQua<ChiTietKhoaOnlineDto> | undefined;
  const bai = data["catalogue.hoc-thu"] as KetQua<BaiHocThuDto> | undefined;
  if (!khoa || khoa.trangThai !== "ok") return null;
  const k = khoa.du;
  const hrefKhoa = `/khoa-online/${k.slug}`;
  return (
    <section className="pub-sec pub-hth">
      <div className="pub-sec-trong pub-hth-trong">
        <div className="pub-hth-chinh">
          {!bai || bai.trangThai === "loi" ? (
            <div className="pub-hth-trang-thai" role="alert">
              <TriangleAlert size={28} aria-hidden="true" />
              <p className="pub-t-title">{props.thongBaoLoi}</p>
              <a href={`${hrefKhoa}/hoc-thu`} className="pub-nut pub-nut--phu">
                <span>Thử lại</span>
              </a>
            </div>
          ) : bai.trangThai === "khong-co" ? null : (
            <article>
              <h2 className="pub-t-h1 pub-hth-ten">{bai.du.ten}</h2>
              {bai.du.thoiLuong ? <p className="pub-t-small pub-hth-phu">{bai.du.thoiLuong}</p> : null}
              {bai.du.loai === "doc" ? (
                <div className="pub-hth-noi-dung">
                  {bai.du.doan.map((d, i) => (
                    <p key={i} className="pub-t-body-l">
                      {d}
                    </p>
                  ))}
                </div>
              ) : bai.du.loai === "video" && bai.du.src ? (
                <video className="pub-hth-video" src={bai.du.src} controls preload="metadata" playsInline controlsList="nodownload" aria-label={`Video học thử: ${bai.du.ten}`} />
              ) : bai.du.loai === "video" ? (
                <div className="pub-hth-trang-thai" role="status">
                  <VideoOff size={28} aria-hidden="true" />
                  <p className="pub-t-title">{props.thongBaoVideo}</p>
                </div>
              ) : null}
            </article>
          )}
          <div className="pub-hth-hanh-dong">
            <Nut href={`/lien-he?subject=khoa-online&product=${encodeURIComponent(k.slug)}`} kieu="chinh">
              {props.nhanTuVan}
            </Nut>
            <Nut href={hrefKhoa} kieu="phu">
              {props.nhanVeKhoa}
            </Nut>
          </div>
        </div>
        <aside className="pub-hth-ben" aria-label="Các bài của khoá">
          <p className="pub-t-title-l pub-hth-ben-ten">{k.ten}</p>
          <ol className="pub-hth-ds">
            {k.chuong.flatMap((ch) => ch.bai).map((b, i) => (
              <li key={b.stableId} className="pub-hth-bai pub-t-small" aria-current={b.hocThu && b.stableId === k.baiHocThuDau?.stableId ? "true" : undefined}>
                <span className="pub-t-small-sb">{String(i + 1).padStart(2, "0")}</span>
                <span className="pub-hth-bai-ten">{b.ten}</span>
                {b.hocThu ? null : (
                  <span className="pub-hth-khoa">
                    <Lock size={14} aria-hidden="true" />
                    {props.nhanSauKhiMua}
                  </span>
                )}
              </li>
            ))}
          </ol>
        </aside>
      </div>
    </section>
  );
}

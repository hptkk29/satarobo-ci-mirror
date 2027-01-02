import Image from "next/image";
import { docMuc } from "@/lib/public-site/noi-dung-trang";
import { hieuUng } from "../../../hieu-ung/lop";
import "../pub3-nhuong-quyen.css";

/** Ảnh PHỐI CẢNH cố định, thứ tự khớp `muc` (schema bắt đúng 5). Ảnh đầu là ảnh đứng. */
const ANH = [
  { tep: "mat-tien", rong: 900, cao: 1200, alt: "Phối cảnh mặt tiền trung tâm Sata Robo: cổng vòm tròn, linh vật robot và bảng hiệu" },
  { tep: "le-tan", rong: 1200, cao: 799, alt: "Phối cảnh khu lễ tân và khu chờ phụ huynh" },
  { tep: "phong-tieu-hoc", rong: 1200, cao: 799, alt: "Phối cảnh phòng học tiểu học với bàn sa bàn robot" },
  { tep: "phong-thcs", rong: 1200, cao: 799, alt: "Phối cảnh phòng học THCS với bàn thực hành robot" },
  { tep: "phong-lam-viec", rong: 1200, cao: 799, alt: "Phối cảnh phòng làm việc của đội ngũ trung tâm" },
] as const;

export function MoHinh({ data }: { props: Record<string, never>; data: Readonly<Record<string, unknown>> }) {
  const d = docMuc("nhuong-quyen", "mo-hinh", data["nhuong-quyen"]);
  if (!d) return null;
  return (
    <section id="mo-hinh" className={`pub-khoi pub-khoi--vien pub-nq-mo-hinh ${hieuUng("hien-dan")}`.trim()}>
      <div className="pub-khoi-trong">
        {d.nhan ? <p className="pub-nq-nhan pub-t-eyebrow">{d.nhan}</p> : null}
        <h2 className="pub-t-d2 pub-nq-h2">{d.tieuDe}</h2>
        {d.moTa ? <p className="pub-t-body-l pub-nq-dan">{d.moTa}</p> : null}
        <ul className="pub-nq-mo-hinh-luoi">
          {ANH.map((a, i) => (
            <li key={a.tep}>
              <figure className="pub-nq-canh">
                <Image
                  src={`/images/nhuong-quyen/${a.tep}.webp`}
                  width={a.rong}
                  height={a.cao}
                  alt={a.alt}
                  sizes={i === 0 ? "(max-width: 639px) 100vw, (max-width: 1023px) 50vw, 420px" : "(max-width: 1023px) 50vw, 400px"}
                  quality={85}
                />
                <figcaption>
                  <span className="pub-t-body-sb">{d.muc[i]!.tieuDe}</span>
                  {d.muc[i]!.moTa ? <span className="pub-t-small pub-nq-canh-phu">{d.muc[i]!.moTa}</span> : null}
                </figcaption>
              </figure>
            </li>
          ))}
        </ul>
        {d.ghiChu ? <p className="pub-t-caption pub-nq-ghi-chu">{d.ghiChu}</p> : null}
      </div>
    </section>
  );
}

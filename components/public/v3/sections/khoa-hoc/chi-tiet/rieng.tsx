import { ArrowRight, Check } from "lucide-react";
import { trangKhoaDto, type KhoiRiengDto } from "@/lib/public-site/bindings/khoa-hoc-dto";
import { vtKhoaHoc } from "@/lib/pub-anh/vi-tri-khoa";
import { KhungAnh } from "../../../ui/khung-anh";
import { Nut } from "../../../ui/nut";
import { HocThu, type HocThuProps } from "../hoc-thu";
import "../pub3-khoa-hoc.css";

type Data = Readonly<Record<string, unknown>>;
type Khoi<K extends KhoiRiengDto["kieu"]> = Extract<KhoiRiengDto, { kieu: K }>;

/** Đầu khối dùng chung: h2 hiển thị + câu dẫn tuỳ chọn. */
function Dau({ tieuDe, moTa, nhan }: { tieuDe: string; moTa?: string | null; nhan?: string | null }) {
  return (
    <div className="pub-kh-r-dau">
      {nhan ? <p className="pub-t-label pub-kh-r-nhan">{nhan}</p> : null}
      <h2 className="pub-t-d2 pub-kh-tieu-de">{tieuDe}</h2>
      {moTa ? <p className="pub-t-body-l pub-kh-r-mo-ta">{moTa}</p> : null}
    </div>
  );
}

/** Figma «Mùa thi của con» (246:115258): ba chặng, chặng khoá này luyện có dấu. */
function MuaThi({ k }: { k: Khoi<"mua-thi"> }) {
  return (
    <section className="pub-khoi pub-kh-r pub-kh-mt">
      <div className="pub-khoi-trong">
        <Dau tieuDe={k.tieuDe} moTa={k.moTa} />
        <ol className="pub-kh-mt-ds">
          {k.chang.map((c) => (
            <li key={c.ten} className={`pub-kh-mt-muc pub-kh-mt-muc--${c.trangThai}`}>
              <p className="pub-t-small-sb pub-kh-mt-trang-thai">
                {c.trangThai === "dang-luyen" ? (
                  <>
                    <Check size={16} aria-hidden="true" />
                    Khoá này luyện
                  </>
                ) : c.trangThai === "truoc" ? (
                  "Chặng trước"
                ) : (
                  "Chặng sau"
                )}
              </p>
              <h3 className="pub-kh-r-ten">{c.ten}</h3>
              <p className="pub-t-body">{c.moTa}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/** Các bước / thẻ: Sata3 «Học không cần màn hình», Sata2 thiết bị, Sata4 «Từ mô phỏng ra sa bàn» (tối + mũi tên + kỹ năng lồng), Sata6 «Từ sa bàn ra đấu trường» (ảnh bên), Sata7 bốn học phần. */
function Buoc({ k }: { k: Khoi<"buoc"> }) {
  const coAnh = k.buoc.some((b) => b.anh);
  return (
    <section className={`pub-khoi pub-kh-r pub-kh-bc pub-kh-r--${k.nen} ${k.anhBen ? "pub-kh-bc--ben" : ""}`.trim()}>
      <div className="pub-khoi-trong">
        <Dau tieuDe={k.tieuDe} moTa={k.moTa} />
        <div className="pub-kh-bc-than">
          <ol className={`pub-kh-bc-ds pub-kh-bc-ds--${k.buoc.length} ${coAnh ? "pub-kh-bc-ds--anh" : ""}`.trim()}>
            {k.buoc.map((b, i) => (
              <li key={b.ten} className={`pub-kh-bc-muc ${b.noiBat ? "pub-kh-bc-muc--noi-bat" : ""}`.trim()}>
                {b.anh ? <KhungAnh anh={b.anh} alt={b.ten} tiLe="the" sizes="(max-width: 1023px) 100vw, 400px" /> : null}
                <div className="pub-kh-bc-chu">
                  {b.nhan ? <p className="pub-t-label pub-kh-r-nhan">{b.nhan}</p> : null}
                  <h3 className="pub-kh-r-ten">{b.ten}</h3>
                  <p className="pub-t-body">{b.moTa}</p>
                </div>
                {k.muiTen && i < k.buoc.length - 1 ? <ArrowRight className="pub-kh-bc-mui-ten" size={28} aria-hidden="true" /> : null}
              </li>
            ))}
          </ol>
          {k.anhBen ? (
            <div className="pub-kh-bc-anh-ben">
              <KhungAnh anh={k.anhBen} alt={k.tieuDe} tiLe="lon" sizes="(max-width: 1023px) 100vw, 560px" />
            </div>
          ) : null}
        </div>
        {k.kyNang ? (
          <div className="pub-kh-bc-ky">
            <h3 className="pub-t-h3">{k.kyNang.tieuDe}</h3>
            <ul className="pub-kh-ky-ds">
              {k.kyNang.muc.map((m) => (
                <li key={m} className="pub-kh-ky-muc pub-t-label">
                  <span className="pub-kh-ky-dau" aria-hidden="true" />
                  {m}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </section>
  );
}

/** Figma Sata3 «Mô hình con sẽ lắp» (246:111911): ảnh lớn đầu tiên + lưới còn lại. */
function MoHinh({ k }: { k: Khoi<"mo-hinh"> }) {
  return (
    <section className="pub-khoi pub-kh-r pub-kh-mh">
      <div className="pub-khoi-trong">
        <Dau tieuDe={k.tieuDe} moTa={k.moTa} />
        <ul className={`pub-kh-mh-ds pub-kh-mh-ds--${k.muc.length}`}>
          {k.muc.map((m) => (
            <li key={m.ten} className="pub-kh-mh-muc">
              <KhungAnh anh={m.anh} alt={`Mô hình ${m.ten}`} tiLe="the" sizes="(max-width: 1023px) 100vw, 560px" />
              <p className="pub-t-body-sb">{m.ten}</p>
              <p className="pub-t-small pub-kh-r-phu">{m.moTa}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** Danh sách chữ: Sata5 «Portfolio» (tường), Sata7 «8 dự án» (2 cột + ảnh), lưới kỹ năng nền tối/tím (Sata5/6/7). */
function Luoi({ k }: { k: Khoi<"luoi"> }) {
  return (
    <section className={`pub-khoi pub-kh-r pub-kh-lg pub-kh-r--${k.nen} pub-kh-lg--${k.dang} ${k.anh ? "pub-kh-lg--anh" : ""}`.trim()}>
      <div className="pub-khoi-trong">
        <div className="pub-kh-lg-chu">
          <Dau tieuDe={k.tieuDe} moTa={k.moTa} nhan={k.nhan} />
          <ul className="pub-kh-lg-ds">
            {k.muc.map((m, i) => (
              <li key={m} className="pub-kh-lg-muc">
                {k.dang === "tuong" ? null : <span className="pub-kh-lg-so pub-t-small-sb">{String(i + 1).padStart(2, "0")}</span>}
                <span>{m}</span>
              </li>
            ))}
          </ul>
        </div>
        {k.anh ? (
          <div className="pub-kh-lg-anh">
            <KhungAnh anh={k.anh} alt={k.tieuDe} tiLe="lon" sizes="(max-width: 1023px) 100vw, 480px" />
          </div>
        ) : null}
      </div>
    </section>
  );
}

/** Sata4 «Thi đấu mỗi tháng» (246:112680): số tổng giải + bảng hạng + dòng hỗ trợ — số từ marketing-policy. */
function Giai({ k }: { k: Khoi<"giai"> }) {
  return (
    <section className="pub-khoi pub-kh-r pub-kh-gi">
      <div className="pub-khoi-trong">
        <Dau tieuDe={k.tieuDe} moTa={k.moTa} />
        <div className="pub-kh-gi-than">
          {k.anh ? <KhungAnh anh={k.anh} alt={k.tieuDe} tiLe="the" sizes="(max-width: 1023px) 100vw, 560px" /> : null}
          <div className="pub-kh-gi-phai">
            <p className="pub-kh-gi-so">{k.so}</p>
            <p className="pub-t-body pub-kh-r-phu">{k.soMoTa}</p>
            <table className="pub-kh-gi-bang pub-t-body">
              <thead>
                <tr>
                  <th scope="col">Hạng</th>
                  <th scope="col">Giải thưởng mỗi kỳ</th>
                </tr>
              </thead>
              <tbody>
                {k.hang.map((h, i) => (
                  <tr key={`${i}-${h.hang}`}>
                    <th scope="row">{h.hang}</th>
                    <td>{h.thuong}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        {k.ghiChu.length > 0 ? (
          <ul className="pub-kh-gi-ghi-chu pub-t-body-sb">
            {k.ghiChu.map((g) => (
              <li key={g}>
                <Check size={18} aria-hidden="true" />
                {g}
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </section>
  );
}

/** Sata6 «Hướng tới quốc gia và WRC» (246:113340): ảnh + ba con số có chú thích. */
function ConSo({ k }: { k: Khoi<"con-so"> }) {
  return (
    <section className="pub-khoi pub-kh-r pub-kh-cs">
      <div className="pub-khoi-trong">
        <Dau tieuDe={k.tieuDe} moTa={k.moTa} />
        <div className="pub-kh-cs-than">
          {k.anh ? <KhungAnh anh={k.anh} alt={k.tieuDe} tiLe="the" sizes="(max-width: 1023px) 100vw, 560px" /> : null}
          <ul className="pub-kh-cs-ds">
            {k.muc.map((m, i) => (
              <li key={`${i}-${m.tieuDe}`} className="pub-kh-cs-muc">
                <p className="pub-kh-cs-so">{m.so}</p>
                <p className="pub-t-body-sb">{m.tieuDe}</p>
                <p className="pub-t-small pub-kh-r-phu">{m.moTa}</p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

/** Sata8 «Điều kiện hoàn 100% học phí» (246:117357): ba điều kiện + ô ghi chú. */
function DieuKien({ k }: { k: Khoi<"dieu-kien"> }) {
  return (
    <section className="pub-khoi pub-kh-r pub-kh-dk">
      <div className="pub-khoi-trong">
        <Dau tieuDe={k.tieuDe} moTa={k.moTa} />
        <ol className="pub-kh-dk-ds">
          {k.muc.map((m, i) => (
            <li key={m.ten} className="pub-kh-dk-muc">
              <span className="pub-kh-dk-so" aria-hidden="true">
                {i + 1}
              </span>
              <h3 className="pub-t-h3">{m.ten}</h3>
              <p className="pub-t-body">{m.moTa}</p>
            </li>
          ))}
        </ol>
        <p className="pub-kh-dk-ghi-chu pub-t-small">{k.ghiChu}</p>
      </div>
    </section>
  );
}

function VeKhoi({ k }: { k: KhoiRiengDto }) {
  switch (k.kieu) {
    case "mua-thi":
      return <MuaThi k={k} />;
    case "buoc":
      return <Buoc k={k} />;
    case "mo-hinh":
      return <MoHinh k={k} />;
    case "luoi":
      return <Luoi k={k} />;
    case "giai":
      return <Giai k={k} />;
    case "con-so":
      return <ConSo k={k} />;
    case "dieu-kien":
      return <DieuKien k={k} />;
  }
}

/** Khối riêng từng khoá (vị trí `truoc` = trước «Con nhận được gì», `sau` = sau kỹ năng). Không có khối ⇒ không vẽ gì. */
export function KhoaRieng({ props, data }: { props: { vi: "truoc" | "sau" }; data: Data }) {
  const ds = trangKhoaDto.parse(data["khoa-hoc.trang"]).rieng[props.vi];
  if (ds.length === 0) return null;
  return (
    <>
      {ds.map((k) => (
        <VeKhoi key={`${k.kieu}-${k.tieuDe}`} k={k} />
      ))}
    </>
  );
}

/**
 * CTA cuối trang chi tiết khoá. Khoá có biến thể (DTO `cuoiTrang`): «ĐĂNG KÝ TRƯỚC MÙA THI» nền tối (Figma 246:115816) hoặc
 * «CON HỢP CẤP NÀO?» dải gọn (246:113051) — chữ + hai nút, cùng đích `hanhDong` của props (popup bắt click). Không có ⇒ khối học thử mặc định.
 */
export function KhoaCuoi({ props, data }: { props: HocThuProps; data: Data }) {
  const d = trangKhoaDto.parse(data["khoa-hoc.trang"]);
  const c = d.cuoiTrang;
  // D2: cấu hình dùng chung cho 9 khoá ⇒ ảnh học thử mang khoá vị trí THEO SLUG của trang (mỗi khoá một vị trí riêng).
  if (!c) return <HocThu props={props.anh?.loai === "thiet-ke" ? { ...props, anh: { ...props.anh, vt: vtKhoaHoc(d.slug, "hoc-thu", "anh") } } : props} />;
  const chinh = props.hanhDong.find((h) => h.kieu === "chinh") ?? props.hanhDong[0]!;
  const phu = props.hanhDong.find((h) => h.kieu === "phu");
  const toi = c.nen === "toi";
  return (
    <section className={`pub-khoi pub-kh-cuoi pub-kh-cuoi--${c.nen}`}>
      <div className="pub-khoi-trong pub-kh-cuoi-trong">
        <div className="pub-kh-cuoi-chu">
          <h2 className={`${toi ? "pub-t-d1" : "pub-t-d2"} pub-kh-tieu-de`}>{c.tieuDe}</h2>
          <p className={`${toi ? "pub-t-body-l" : "pub-t-body"} pub-kh-cuoi-mo-ta`}>{c.moTa}</p>
        </div>
        <div className="pub-kh-cuoi-nut">
          <Nut href={chinh.href} kieu="chinh">
            {c.nutChinh}
          </Nut>
          {phu ? (
            <Nut href={phu.href} kieu={toi ? "anh" : "phu"}>
              {phu.nhan}
            </Nut>
          ) : null}
        </div>
      </div>
    </section>
  );
}

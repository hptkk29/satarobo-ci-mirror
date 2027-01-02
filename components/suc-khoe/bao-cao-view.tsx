/**
 * BẢN VẼ DUY NHẤT của báo cáo sức khỏe cá nhân (Owner 29/12/2026): trang công khai (hai hồ sơ mẫu) và Cổng phụ huynh cùng gọi component này với kết quả
 * của `taoBaoCao`. Muốn thêm gì vào bản demo thì phải thêm vào đây, tức là Cổng cũng có. Không hook, không gọi mạng.
 *
 * Hai mức (FIX-03): MỨC 1 đọc trong 15–30 giây; MỨC 2 nằm trong một `<details>` do người đọc tự mở. 🔴 Cảnh báo (số đo khác nhiều, dị ứng, hạn chế vận động,
 * cần hỏi bác sĩ) luôn ở MỨC 1, không bao giờ chỉ nằm trong phần mở rộng.
 * Chỉ chữ và số liệu (Owner 30/12/2026): không emoji, không ảnh, không bộ icon minh họa; mũi tên của `<details>` là hình duy nhất. Lưới `[SK-BCV-09]` canh.
 */
import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import type { MaCau } from "@/lib/suc-khoe/bao-cao/cau-hoi";
import type { BaoCaoSucKhoe, ChiSoBaoCao, DiemSang, GoiY, PhanGoiY, ThanhSo } from "@/lib/suc-khoe/bao-cao/tao-bao-cao";
import "./bao-cao.css";

const TRANG_THAI: Record<ChiSoBaoCao["trangThai"], string> = { tot: "Đang tốt", "de-y": "Nên để ý", "ghi-nhan": "" };

/** Thang số: dải khuyến nghị, vạch mốc và chỗ đứng của người này. Chữ đọc được nằm ở câu so sánh ngay dưới nên thang ẩn với trình đọc. */
function Thang({ t, ten }: { t: ThanhSo; ten: string }) {
  const viTri = (g: number) => Math.min(100, Math.max(0, ((g - t.dau) / (t.cuoi - t.dau)) * 100));
  const cua = viTri(t.cua);
  // Nhãn tên không tràn khỏi thẻ khi số đo nằm sát hai đầu thang.
  const nhan = Math.min(84, Math.max(16, cua));
  return (
    <div className="bcsk-thang" aria-hidden="true">
      <i style={{ left: `${viTri(t.tu)}%`, width: `${viTri(t.den) - viTri(t.tu)}%` }} />
      {t.moc !== null && <u style={{ left: `${viTri(t.moc)}%` }} />}
      <b style={{ left: `${cua}%` }} />
      <span style={nhan > 50 ? { right: `${100 - nhan}%`, transform: "translateX(50%)" } : { left: `${nhan}%`, transform: "translateX(-50%)" }}>{ten}</span>
    </div>
  );
}

function OChiSo({ c, ten }: { c: ChiSoBaoCao; ten: string }) {
  return (
    <li className="bcsk-so" data-tt={c.trangThai}>
      <div className="bcsk-so-dau">
        <span>{c.ten}</span>
        {TRANG_THAI[c.trangThai] && <em>{TRANG_THAI[c.trangThai]}</em>}
      </div>
      <p className="bcsk-so-gia">
        <strong>{c.giaTri}</strong> {c.donVi}
      </p>
      {c.thanh && <Thang t={c.thanh} ten={ten} />}
      {c.moc && <p className="bcsk-so-ss">{c.moc}</p>}
    </li>
  );
}

function Khoi({ ma, tieuDe, mo, children }: { ma: string; tieuDe: string; mo?: string; children: ReactNode }) {
  return (
    <section className={`bcsk-khoi bcsk-khoi--${ma}`} aria-label={tieuDe}>
      <h3 className="bcsk-h">{tieuDe}</h3>
      {mo && <p className="bcsk-mo">{mo}</p>}
      {children}
    </section>
  );
}

/** Phần chưa đủ dữ liệu / cần hỏi bác sĩ: nói lý do, và nút đi tới đúng câu còn thiếu (chỉ ở Cổng). */
function GhiChu({ p, onTraLoi }: { p: PhanGoiY<unknown>; onTraLoi?: (ma: MaCau) => void }) {
  if (!p.ghiChu) return null;
  return (
    <div className="bcsk-ghi" data-tt={p.trangThai}>
      <p>{p.ghiChu}</p>
      {onTraLoi && p.thieu[0] && (
        <button type="button" onClick={() => onTraLoi(p.thieu[0]!)}>
          Trả lời thêm
        </button>
      )}
    </div>
  );
}

/** Mức 1: mỗi dòng một tên lớn, một câu ngắn, bên phải là thông tin thật (số phút, số buổi, chỗ chơi; với ai, lúc nào). */
function DanhSach({ ds, cau }: { ds: readonly GoiY[]; cau: (g: GoiY) => string }) {
  return (
    <ul className="bcsk-ds">
      {ds.map((g) => (
        <li key={g.id}>
          <div>
            <b>{g.ten}</b>
            <p>{hoaDau(cau(g))}</p>
          </div>
          <p className="bcsk-tt">
            {g.thongTin.map((t) => (
              <span key={t}>{t}</span>
            ))}
          </p>
        </li>
      ))}
    </ul>
  );
}

function DsGoiY({ ds }: { ds: readonly GoiY[] }) {
  return (
    <ul className="bcsk-goi">
      {ds.map((g) => (
        <li key={g.id}>
          <div>
            <b>{g.ten}</b>
            <p className="bcsk-vi">Vì {g.lyDo.join(", ")}.</p>
            <p>{g.cach}</p>
            {g.anToan && (
              <p>
                <strong>An toàn:</strong> {g.anToan}
              </p>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

const hoaDau = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const TEN_BUA = { sang: "Sáng", trua: "Trưa", toi: "Tối", phu: "Bữa phụ" } as const;

export function BaoCaoView({
  ten,
  bc,
  phu,
  minhHoa = false,
  cong = false,
  giua,
  onTraLoi,
}: {
  ten: string;
  bc: BaoCaoSucKhoe;
  /** Dòng nhỏ cạnh tuổi, vd «đo ngày 29/12/2026». */
  phu?: string;
  /** Hồ sơ giả lập ở trang công khai ⇒ gắn nhãn thấy được. */
  minhHoa?: boolean;
  /** Ở Cổng phụ huynh: việc của tuần này đứng trước, chỉ số và gợi ý theo sau (thiết kế duyệt 30/12). */
  cong?: boolean;
  /** Chỗ chen lời mời ở trang công khai: đứng sau khi đã thấy chỉ số, nhận xét và môn hợp với riêng người này. */
  giua?: ReactNode;
  onTraLoi?: (ma: MaCau) => void;
}) {
  const nguon = [...new Map([...bc.chiSo.flatMap((c) => c.nguon ?? []), ...bc.chuY.map((d) => d.nguon)].map((n) => [n.url, n])).values()];
  const coThang = bc.chiSo.filter((c) => c.thanh);
  const khongThang = bc.chiSo.filter((c) => !c.thanh);
  const chiTiet = bc.chiSo.length + bc.theThao.muc.length + bc.bua.muc.length + bc.giaDinh.muc.length > 0;
  const tieuDeSo = cong ? "Chỉ số so với tuổi" : `Chỉ số của ${ten}`;
  const phanSo = (
    <section className="bcsk-khoi bcsk-khoi--so" aria-label={tieuDeSo}>
      <h3 className="bcsk-h">{tieuDeSo}</h3>
      {bc.chiSo.length ? (
        <>
          <ul className="bcsk-luoi">
            {coThang.map((c) => (
              <OChiSo key={c.ma} c={c} ten={ten} />
            ))}
          </ul>
          {khongThang.length > 0 && (
            <ul className="bcsk-nho">
              {khongThang.map((c) => (
                <li key={c.ma} data-tt={c.trangThai}>
                  <span>{c.ten}</span>
                  <b>
                    {c.giaTri} {c.donVi}
                  </b>
                </li>
              ))}
            </ul>
          )}
        </>
      ) : (
        <p className="bcsk-mo">Chưa có số đo hay câu trả lời nào.</p>
      )}
    </section>
  );
  const phanChuY = bc.chuY.length > 0 && (
    <Khoi ma="chu-y" tieuDe={cong ? "Tuần này nên quan tâm" : `${["Một", "Hai", "Ba"][bc.chuY.length - 1]} điều nên quan tâm`}>
      <ol className="bcsk-uu">
        {bc.chuY.map((d) => (
          <li key={d.ma} data-ma={d.ma}>
            <b>{d.tieuDe}</b>
            {/* Số đo khác nhiều so với cùng tuổi: nói đủ ngay ở mức 1. */}
            {d.ma === "so-do" && <p>{d.nhanXet}</p>}
            <p>{d.ma === "so-do" ? d.viec[1] : d.viec[0]}</p>
          </li>
        ))}
      </ol>
    </Khoi>
  );
  const phanSang = (cong || bc.chuY.length === 0) && bc.diemSang.length > 0 && (
    <Khoi ma="tot" tieuDe="Đang tốt">
      <Sang ds={bc.diemSang} />
    </Khoi>
  );
  const phanMon = (
    <Khoi ma="the-thao" tieuDe={`Môn hợp với ${ten}`}>
      {bc.theThao.muc.length > 0 && <DanhSach ds={bc.theThao.muc} cau={(g) => g.lyDo[0] ?? ""} />}
      <GhiChu p={bc.theThao} onTraLoi={onTraLoi} />
    </Khoi>
  );
  const phanBua = (
    <Khoi ma="bua" tieuDe="Gợi ý món cho một ngày">
      {bc.bua.muc.length > 0 && (
        <dl className="bcsk-td">
          {bc.bua.muc.map((b) => (
            <div key={b.bua}>
              <dt>{TEN_BUA[b.bua]}</dt>
              <dd>
                {b.mon.map((m) => (
                  <b key={m.id}>{m.ten}</b>
                ))}
                {b.mon.length === 0 && <b>Chưa có món phù hợp</b>}
                {b.trong && <p>{b.trong}</p>}
                {/* Lưu ý hóc, xương là cảnh báo an toàn ⇒ ở mức 1. */}
                {b.mon.map((m) => (m.luuY ? <p key={m.id}>{m.luuY}</p> : null))}
              </dd>
            </div>
          ))}
        </dl>
      )}
      <GhiChu p={bc.bua} onTraLoi={onTraLoi} />
    </Khoi>
  );
  const phanGiaDinh = (
    <Khoi ma="gia-dinh" tieuDe="Cả nhà cùng làm">
      {bc.giaDinh.muc.length > 0 && <DanhSach ds={bc.giaDinh.muc.slice(0, 2)} cau={(g) => g.cach} />}
      <GhiChu p={bc.giaDinh} onTraLoi={onTraLoi} />
    </Khoi>
  );
  return (
    <article className="bcsk" aria-label={`Báo cáo sức khỏe của ${ten}${minhHoa ? ", báo cáo minh họa" : ""}`} data-testid="bao-cao-suc-khoe">
      <header className="bcsk-dau">
        <div>
          <h2 className="bcsk-ten">Báo cáo của {ten}</h2>
          <p>
            {hoaDau(bc.tuoiChu)}
            {phu ? ` · ${phu}` : ""}
          </p>
        </div>
        {minhHoa && <span className="bcsk-nhan">Báo cáo minh họa</span>}
      </header>

      {cong ? (
        <>
          {phanChuY}
          {phanSang}
          {phanGiaDinh}
          {phanSo}
          <div className="bcsk-doi bcsk-doi--mon">
            {phanMon}
            {phanBua}
          </div>
          {giua}
        </>
      ) : (
        <>
          {phanSo}
          {phanChuY}
          {phanSang}
          {phanMon}
          {giua}
          <div className="bcsk-doi">
            {phanBua}
            {phanGiaDinh}
          </div>
        </>
      )}

      {chiTiet && (
        <details className="bcsk-sau" data-testid="bao-cao-chi-tiet">
          <summary>
            Xem căn cứ và phân tích chi tiết
            <ChevronDown size={20} aria-hidden="true" />
          </summary>
          <div>
            {bc.chiSo.length > 0 && (
              <Khoi ma="can-cu" tieuDe="Từng con số so với mốc nào" mo="Vùng đậm trên thang là khoảng tham chiếu theo tuổi. Giờ ngủ, vận động và màn hình là ước chừng từ câu trả lời.">
                <dl className="bcsk-dl">
                  {bc.chiSo.map((c) => (
                    <div key={c.ma}>
                      <dt>{c.ten}</dt>
                      {c.so && <dd>{c.so}</dd>}
                      <dd>
                        <strong>Nên làm:</strong> {c.viec}
                      </dd>
                    </div>
                  ))}
                </dl>
                {/* Ở trang công khai, có điều cần quan tâm thì điểm tốt nằm ở mức 2 cho gọn. */}
                <Sang ds={!cong && bc.chuY.length ? bc.diemSang : []} />
              </Khoi>
            )}
            {bc.chuY.length > 0 && (
              <Khoi ma="vi-sao" tieuDe="Vì sao nên quan tâm, và làm gì">
                <ul className="bcsk-vs">
                  {bc.chuY.map((d) => (
                    <li key={d.ma}>
                      <b>{d.tieuDe}</b>
                      <p>{d.nhanXet}</p>
                      <ul>
                        {d.viec.map((v) => (
                          <li key={v}>{v}</li>
                        ))}
                      </ul>
                      <p className="bcsk-nguon">Dựa trên: {d.duaTren}.</p>
                    </li>
                  ))}
                </ul>
              </Khoi>
            )}
            {bc.theThao.muc.length > 0 && (
              <Khoi ma="mon-ky" tieuDe="Vì sao chọn các môn này, bắt đầu thế nào" mo={bc.theThao.nhip || undefined}>
                <DsGoiY ds={bc.theThao.muc} />
              </Khoi>
            )}
            {bc.bua.muc.length > 0 && (
              <Khoi ma="bua-ky" tieuDe="Từng bữa có gì, đổi món nào" mo="Món Việt quen thuộc, nấu chung cho cả nhà. Mỗi bữa ghép nhiều nhóm thực phẩm; đây là gợi ý, không phải thực đơn phải theo.">
                <ul className="bcsk-bk">
                  {bc.bua.muc.map((b) => (
                    <li key={b.bua}>
                      <span>{b.ten}</span>
                      {b.coGi && (
                        <p>
                          <strong>{b.coGi}.</strong>
                          {b.lyDo ? ` ${hoaDau(b.lyDo)}.` : ""}
                        </p>
                      )}
                      <ul>
                        {b.mon.map((m) => (
                          <li key={m.id}>
                            <b>{m.ten}</b>: {m.nguyenLieu}.{m.thay ? ` ${m.thay}.` : ""}
                            {m.luuY ? ` ${m.luuY}` : ""}
                          </li>
                        ))}
                      </ul>
                      {b.doi.length > 0 && <p>Đổi món: {b.doi.map((m) => m.ten).join(" hoặc ")}</p>}
                    </li>
                  ))}
                </ul>
              </Khoi>
            )}
            {bc.bua.luuYDiUng.length > 0 && (
              <Khoi ma="di-ung" tieuDe="Lưu ý khi có dị ứng">
                <ul className="bcsk-vach">
                  {bc.bua.luuYDiUng.map((l) => (
                    <li key={l}>{l}</li>
                  ))}
                </ul>
              </Khoi>
            )}
            {bc.giaDinh.muc.length > 0 && (
              <Khoi ma="nha-ky" tieuDe="Các hoạt động cho cả nhà">
                <DsGoiY ds={bc.giaDinh.muc} />
              </Khoi>
            )}
            {nguon.length > 0 && (
              <Khoi ma="nguon" tieuDe="Các mốc so sánh lấy từ đâu">
                <ul className="bcsk-vach">
                  {nguon.map((n) => (
                    <li key={n.url}>
                      <a href={n.url} target="_blank" rel="noopener noreferrer">
                        {n.ten}
                      </a>
                    </li>
                  ))}
                </ul>
              </Khoi>
            )}
            <p className="bcsk-nguon">Bộ quy tắc {bc.phienBan.replace("bao-cao/", "")}.</p>
          </div>
        </details>
      )}
      <p className="bcsk-cuoi">Thông tin tham khảo, không thay cho khám bác sĩ.</p>
    </article>
  );
}

function Sang({ ds }: { ds: readonly DiemSang[] }) {
  return ds.length ? (
    <ul className="bcsk-sang">
      {ds.map((d) => (
        <li key={d.nhanXet}>
          {d.nhanXet} <strong>Nên làm:</strong> {d.viec}
        </li>
      ))}
    </ul>
  ) : null;
}

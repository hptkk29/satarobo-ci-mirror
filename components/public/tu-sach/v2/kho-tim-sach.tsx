"use client";
/**
 * «Tìm sách» bản V2: một ô tìm cho cả ebook lẫn sách giáo khoa; không gõ gì thì chọn ngăn rồi lọc (chủ đề · lớp · môn như bản đang chạy).
 * Dữ liệu, liên kết, trình đọc và cổng tải giữ nguyên (`useTuSachVm`). Sách giáo khoa là liên kết ra ngoài, không đòi SĐT.
 */
import { useState, type ReactNode } from "react";
import type { Sgk } from "@/lib/tu-sach/sgk";
import { ghiSuKien } from "@/lib/goc-gia-dinh/su-kien";
import { timSach } from "../tim";
import type { TuSachVm } from "../vm";
import { TrinhDocV2 } from "./trinh-doc";

const EBOOK_HIEN_TRUOC = 6;
const SGK_MOI_LUOT = 12;

/** Cố ý KHÔNG gửi tên sách / lớp lên đo lường. */
const ghiMoNgoai = () => ghiSuKien("external_book_open", { tinhNang: "tu-sach" });

function LuoiEbook({ ds, onDoc }: { ds: TuSachVm["ebooks"]; onDoc: () => void }) {
  return (
    <ul className="tsv-ebooks">
      {ds.map((e) => (
        <li key={e.so}>
          <button
            type="button"
            className="tsv-bia"
            onClick={() => {
              onDoc();
              e.doc();
            }}
            aria-label={e.ariaDoc}
          >
            <img src={e.cover} alt={e.alt} loading="lazy" width={240} height={320} />
          </button>
          <h3>{e.ten}</h3>
          <p className="tsv-nguon">
            Sata Robo biên soạn · {e.chuDe} · {e.soTrang} trang
          </p>
          <p className="tsv-doi-tuong">{e.moTa}</p>
          <div className="tsv-nut">
            <button
              type="button"
              className="btn btn-acc"
              onClick={() => {
                onDoc();
                e.doc();
              }}
            >
              Đọc thử
            </button>
            <button type="button" className="btn btn-line" onClick={e.tai} aria-label={e.ariaTai}>
              Tải PDF
            </button>
          </div>
        </li>
      ))}
    </ul>
  );
}

type DongSgk = { khoa: string; ten: string; mon: string; mau: string; lop: string; url: string };

function LuoiSgk({ ds }: { ds: DongSgk[] }) {
  return (
    <ul className="tsv-sgk">
      {ds.map((b) => (
        <li key={b.khoa}>
          <a href={b.url} target="_blank" rel="noopener noreferrer" onClick={ghiMoNgoai} aria-label={`${b.ten} — mở tại Nhà xuất bản Giáo dục Việt Nam (thẻ mới)`}>
            <span className="tsv-sgk-bia" style={{ "--c": b.mau } as React.CSSProperties} aria-hidden="true">
              <b>{b.lop.replace("Lớp ", "")}</b>
            </span>
            <span className="tsv-sgk-chu">
              <b>{b.ten}</b>
              <small>
                {b.lop} · Nguồn: NXBGD
              </small>
            </span>
            <span className="tsv-sgk-mo" aria-hidden="true">
              Mở ↗
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}

const LUU_Y_NXB =
  "Sách giáo khoa mở ở thẻ mới, trên trang của Nhà xuất bản Giáo dục Việt Nam (taphuan.nxbgd.vn). Sata Robo không giữ tệp sách và không cần số điện thoại.";

export function KhoTimSach({ vm, duoiOTim = null }: { vm: TuSachVm; /** Chen dưới ô tìm khi CHƯA gõ gì (đang tìm thì kết quả đứng ngay dưới ô). */ duoiOTim?: ReactNode }) {
  const [q, setQ] = useState("");
  const [moDoc, setMoDoc] = useState(false);
  const [hetEbook, setHetEbook] = useState(false);
  const [soSgk, setSoSgk] = useState(SGK_MOI_LUOT);

  const dangTim = q.trim().length > 0;
  const kq = dangTim ? timSach(q) : null;
  const ebookKhop = new Set(kq?.ebook.map((e) => e.so));
  const ebookTim = vm.ebooks.filter((e) => ebookKhop.has(e.so));
  const mauMon = new Map(vm.monHoc.map((m) => [m.ten, m.mau]));
  const tuSgk = (b: Sgk): DongSgk => ({
    khoa: b.id,
    ten: [b.ten, b.tap, b.phu].filter(Boolean).join(" · "),
    mon: b.mon,
    mau: "#6b21a8",
    lop: `Lớp ${b.lop}`,
    url: b.url,
  });
  const dsLop: DongSgk[] = vm.sach.map((b) => ({
    khoa: b.url,
    ten: [b.ten, b.dongPhu.trim() && !b.ten.includes(b.dongPhu) ? b.dongPhu : ""].filter(Boolean).join(" · "),
    mon: b.mon,
    mau: mauMon.get(b.mon) ?? b.mau,
    lop: b.lop,
    url: b.url,
  }));

  const goTim = (v: string) => {
    // Kết quả tìm phải quét đủ 20 ebook ⇒ bỏ lọc chủ đề đang chọn.
    if (!dangTim && v.trim()) vm.chuDeEbook[0]!.pick();
    setQ(v);
    setSoSgk(SGK_MOI_LUOT);
  };

  const dsEbook = hetEbook ? vm.ebooks : vm.ebooks.slice(0, EBOOK_HIEN_TRUOC);
  const nutThem = (con: number) =>
    con > 0 ? (
      <button type="button" className="btn btn-line tsv-them" onClick={() => setSoSgk((n) => n + SGK_MOI_LUOT)}>
        Xem thêm sách giáo khoa (còn {con})
      </button>
    ) : null;

  return (
    <div className="tsv-tim">
      <h2 className="sr">Danh sách sách</h2>
      <label className="tsv-o-tim">
        <span>Tìm sách</span>
        <input type="search" value={q} onChange={(e) => goTim(e.target.value)} placeholder="Ví dụ: toan 3, tieng anh, gia dinh" autoComplete="off" enterKeyHint="search" />
      </label>

      {kq ? (
        <div>
          <p className="tsv-dem" role="status">
            {ebookTim.length} ebook và {kq.sgk.length} sách giáo khoa khớp “{q.trim()}”
          </p>
          {!ebookTim.length && !kq.sgk.length ? (
            <p className="tsv-rong">Chưa thấy cuốn nào. Thử gõ ngắn hơn, ví dụ “toan 3” hoặc “gia dinh”, không cần dấu.</p>
          ) : null}
          {kq.sgk.length ? (
            <>
              <h2 className="tsv-h-nho">Sách giáo khoa</h2>
              <p className="tsv-luu-y">{LUU_Y_NXB}</p>
              <LuoiSgk ds={kq.sgk.slice(0, soSgk).map(tuSgk)} />
              {nutThem(kq.sgk.length - soSgk)}
            </>
          ) : null}
          {ebookTim.length ? (
            <>
              <h2 className="tsv-h-nho">Ebook Sata Robo</h2>
              <LuoiEbook ds={ebookTim} onDoc={() => setMoDoc(true)} />
            </>
          ) : null}
        </div>
      ) : (
        <>
          {duoiOTim}
          <div className="tsv-ngan" role="tablist" aria-label="Ngăn sách">
            {vm.khoTabs.map((k) => (
              <button key={k.ten} type="button" role="tab" aria-selected={k.on} onClick={k.pick}>
                <b>{k.ten}</b>
                <small>{k.phu}</small>
              </button>
            ))}
          </div>
          {vm.laKhoSgk ? (
            <>
              <fieldset className="tsv-lop">
                <legend>Con học lớp mấy?</legend>
                <div>
                  {vm.capHoc.flatMap((c) =>
                    c.lop.map((l) => (
                      <button
                        key={l.so}
                        type="button"
                        aria-pressed={l.on}
                        aria-label={l.aria}
                        onClick={() => {
                          setSoSgk(SGK_MOI_LUOT);
                          l.pick();
                        }}
                      >
                        {l.so}
                      </button>
                    )),
                  )}
                </div>
              </fieldset>
              <label className="tsv-chon-mon">
                <span>Môn</span>
                <select
                  value={vm.monHoc.find((m) => m.on)?.ten ?? "Tất cả môn"}
                  onChange={(e) => {
                    const m = vm.monHoc.find((x) => x.ten === e.target.value);
                    // `pick` của môn đang chọn là «bỏ chọn» — chỉ gọi khi đổi sang môn khác.
                    if (m && !m.on) m.pick();
                    setSoSgk(SGK_MOI_LUOT);
                  }}
                >
                  {vm.monHoc.map((m) => (
                    <option key={m.ten} value={m.ten}>
                      {m.ten}
                    </option>
                  ))}
                </select>
              </label>
              <p className="tsv-dem" role="status">
                {vm.tieuDeKetQua}: {vm.sach.length} cuốn sách giáo khoa
              </p>
              <p className="tsv-luu-y">{LUU_Y_NXB}</p>
              <LuoiSgk ds={dsLop.slice(0, soSgk)} />
              {nutThem(dsLop.length - soSgk)}
            </>
          ) : (
            <>
              <div className="tsv-chu-de" role="group" aria-label="Lọc ebook theo chủ đề">
                {vm.chuDeEbook.map((c) => (
                  <button key={c.ten} type="button" aria-pressed={c.on} onClick={c.pick}>
                    {c.ten} <span>{c.so}</span>
                  </button>
                ))}
              </div>
              <p className="tsv-luu-y">Đọc thử không cần điền gì. Muốn đọc tiếp hoặc tải PDF, ba mẹ để lại thông tin một lần.</p>
              <LuoiEbook ds={dsEbook} onDoc={() => setMoDoc(true)} />
              {vm.ebooks.length > EBOOK_HIEN_TRUOC ? (
                <button type="button" className="btn btn-line tsv-them" aria-expanded={hetEbook} onClick={() => setHetEbook(!hetEbook)}>
                  {hetEbook ? "Thu gọn" : `Xem cả ${vm.ebooks.length} cuốn`}
                </button>
              ) : null}
            </>
          )}
        </>
      )}

      {moDoc ? <TrinhDocV2 vm={vm} onDong={() => setMoDoc(false)} /> : null}
    </div>
  );
}

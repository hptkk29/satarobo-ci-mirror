"use client";
/**
 * «Thư viện sách» + «Kết quả tìm kiếm» bản V2 (Figma 229:113641 / 229:114426 / 229:128937): ô tìm trên cùng, cột lọc, lưới bìa.
 * Một ô tìm cho cả ebook lẫn sách giáo khoa; không gõ gì thì lọc theo loại sách → lớp · môn (hoặc chủ đề ebook) như bản đang chạy.
 * Mỗi bộ lọc chọn MỘT giá trị như dữ liệu cho phép. Không có «bộ sách» / «vở bài tập» / sắp xếp: dữ liệu không có.
 */
import { useState, type FormEvent } from "react";
import { Search, SlidersHorizontal, X } from "lucide-react";
import type { Sgk } from "@/lib/tu-sach/sgk";
import { SGK } from "@/lib/tu-sach/sgk";
import { timSach } from "../tim";
import type { TuSachVm } from "../vm";
import { TheEbook, TheSgk } from "./bia-sach";

const MOI_LUOT = 12;

const LUU_Y_NXB =
  "Sách giáo khoa mở ở thẻ mới, trên trang của Nhà xuất bản Giáo dục Việt Nam (taphuan.nxbgd.vn). Sata Robo không giữ tệp sách và không cần số điện thoại.";

function LuoiSgk({ ds }: { ds: readonly Sgk[] }) {
  return (
    <ul className="tsv-luoi">
      {ds.map((b) => (
        <li key={b.id}>
          <TheSgk sach={b} />
        </li>
      ))}
    </ul>
  );
}

function LuoiEbook({ ds }: { ds: TuSachVm["ebooks"] }) {
  return (
    <ul className="tsv-luoi">
      {ds.map((e) => (
        <li key={e.so}>
          <TheEbook so={e.so} ten={e.ten} cover={e.cover} phu={`${e.chuDe} · ${e.soTrang} trang`} />
        </li>
      ))}
    </ul>
  );
}

export function KhoTimSach({
  vm,
  q,
  onQ,
}: {
  vm: TuSachVm;
  /** Từ khoá do trang giữ: ô tìm ở màn đầu chuyển sang đây mà không phải gõ lại. */
  q: string;
  onQ: (q: string) => void;
}) {
  const [moLoc, setMoLoc] = useState(false);
  const [so, setSo] = useState(MOI_LUOT);

  const dangTim = q.trim().length > 0;
  const kq = dangTim ? timSach(q) : null;
  const ebookKhop = new Set(kq?.ebook.map((e) => e.so));
  const ebookTim = vm.ebooks.filter((e) => ebookKhop.has(e.so));
  // Bản đang chạy trả `url` chứ không trả mã sách; mã nằm trong danh mục.
  const theoUrl = new Map(SGK.map((b) => [b.url, b]));
  const sgkLop = vm.sach.map((b) => theoUrl.get(b.url)).filter((b): b is Sgk => !!b);

  const goTim = (v: string) => {
    // Kết quả tìm phải quét đủ ebook ⇒ bỏ lọc chủ đề đang chọn.
    if (!dangTim && v.trim()) vm.chuDeEbook[0]!.pick();
    onQ(v);
    setSo(MOI_LUOT);
  };
  /** Bấm một bộ lọc khi đang tìm ⇒ bỏ từ khoá, để thứ đang bấm có tác dụng ngay (bộ lọc không áp lên kết quả tìm). */
  const loc = (chon: () => void) => () => {
    onQ("");
    setSo(MOI_LUOT);
    chon();
  };

  const nutThem = (con: number) =>
    con > 0 ? (
      <button type="button" className="tsv-nut-vien tsv-them" onClick={() => setSo((n) => n + MOI_LUOT)}>
        Xem thêm {Math.min(con, MOI_LUOT)} cuốn (còn {con})
      </button>
    ) : null;

  const cacLop = vm.capHoc.flatMap((c) => c.lop);

  return (
    <div className="tsv-tim">
      <h2 className="sr">Danh sách sách</h2>
      <form role="search" className="tsv-o-lon tsv-o-tv" onSubmit={(e: FormEvent) => e.preventDefault()}>
        <Search size={22} aria-hidden="true" />
        <input type="search" value={q} onChange={(e) => goTim(e.target.value)} placeholder="Tìm tên sách, môn học hoặc lớp" aria-label="Tìm sách" autoComplete="off" enterKeyHint="search" />
        {dangTim ? (
          <button type="button" className="tsv-o-xoa" aria-label="Xoá từ khoá" onClick={() => goTim("")}>
            <X size={20} aria-hidden="true" />
          </button>
        ) : null}
      </form>

      <div className="tsv-tv">
        <button type="button" className="tsv-nut-vien tsv-nut-loc" aria-expanded={moLoc} aria-controls="tsv-bo-loc" onClick={() => setMoLoc(!moLoc)}>
          <SlidersHorizontal size={18} aria-hidden="true" /> Lọc
        </button>
        <div id="tsv-bo-loc" className={moLoc ? "tsv-loc mo" : "tsv-loc"}>
          <fieldset>
            <legend>Loại sách</legend>
            <div className="tsv-loc-dong">
              {vm.khoTabs.map((k) => (
                <button key={k.ten} type="button" aria-pressed={!dangTim && k.on} onClick={loc(k.pick)}>
                  <span aria-hidden="true" />
                  {k.ten}
                </button>
              ))}
            </div>
          </fieldset>
          {vm.laKhoSgk ? (
            <>
              <fieldset>
                <legend>Lớp</legend>
                {vm.lopUocTinh ? <p className="tsv-loc-ghi" data-testid="tsv-loc-lop-uoc-tinh">Lớp ước tính theo ngày sinh. Chọn lớp khác nếu chưa đúng.</p> : null}
                <div className="tsv-loc-lop">
                  {cacLop.map((l) => (
                    <button key={l.so} type="button" className="tsv-chip" aria-pressed={!dangTim && l.on} aria-label={l.aria} onClick={loc(l.pick)}>
                      {l.so}
                    </button>
                  ))}
                </div>
              </fieldset>
              <fieldset>
                <legend>Môn</legend>
                <div className="tsv-loc-dong">
                  {vm.monHoc.map((m) => (
                    // `pick` của môn đang chọn là «bỏ chọn» — chỉ gọi khi đổi sang môn khác.
                    <button key={m.ten} type="button" aria-pressed={!dangTim && m.on} onClick={loc(m.on ? () => undefined : m.pick)}>
                      <span aria-hidden="true" />
                      {m.ten}
                    </button>
                  ))}
                </div>
              </fieldset>
            </>
          ) : (
            <fieldset>
              <legend>Chủ đề</legend>
              <div className="tsv-loc-dong">
                {vm.chuDeEbook.map((c) => (
                  <button key={c.ten} type="button" aria-pressed={!dangTim && c.on} onClick={loc(c.pick)}>
                    <span aria-hidden="true" />
                    {c.ten} ({c.so})
                  </button>
                ))}
              </div>
            </fieldset>
          )}
          <button
            type="button"
            className="tsv-lien-ket"
            onClick={loc(() => {
              vm.chuDeEbook[0]!.pick();
              vm.xoaLoc();
            })}
          >
            Xoá bộ lọc
          </button>
        </div>

        <div className="tsv-tv-kq">
          {kq ? (
            <>
              <p className="tsv-dem" role="status">
                {ebookTim.length} ebook và {kq.sgk.length} sách giáo khoa khớp “{q.trim()}”
              </p>
              {!ebookTim.length && !kq.sgk.length ? (
                <div className="tsv-rong">
                  <p>Chưa thấy cuốn nào. Thử gõ ngắn hơn, ví dụ “toan 3” hoặc “gia dinh”, không cần dấu.</p>
                  <button type="button" className="tsv-nut-vien" onClick={() => goTim("")}>
                    Xoá từ khoá
                  </button>
                </div>
              ) : null}
              {kq.sgk.length ? (
                <>
                  <h2 className="tsv-h-nho">Sách giáo khoa</h2>
                  <p className="tsv-luu-y">{LUU_Y_NXB}</p>
                  <LuoiSgk ds={kq.sgk.slice(0, so)} />
                  {nutThem(kq.sgk.length - so)}
                </>
              ) : null}
              {ebookTim.length ? (
                <>
                  <h2 className="tsv-h-nho">Ebook Sata Robo</h2>
                  <LuoiEbook ds={ebookTim} />
                </>
              ) : null}
            </>
          ) : vm.laKhoSgk ? (
            <>
              <p className="tsv-dem" role="status">
                {vm.tieuDeKetQua}: {vm.sach.length} cuốn sách giáo khoa
              </p>
              <p className="tsv-luu-y">{LUU_Y_NXB}</p>
              <LuoiSgk ds={sgkLop.slice(0, so)} />
              {nutThem(sgkLop.length - so)}
            </>
          ) : (
            <>
              <p className="tsv-dem" role="status">
                Ebook Sata Robo: {vm.ebooks.length} cuốn
              </p>
              <p className="tsv-luu-y">Đọc thử không cần điền gì. Muốn đọc tiếp ebook, ba mẹ để lại thông tin một lần.</p>
              <LuoiEbook ds={vm.ebooks.slice(0, so)} />
              {nutThem(vm.ebooks.length - so)}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

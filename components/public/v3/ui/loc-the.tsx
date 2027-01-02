"use client";

/**
 * Danh sách thẻ có BỘ LỌC + SẮP XẾP (Figma «Khoá online · danh sách»: bộ lọc Danh mục · Lớp của con · Học phí, công tắc «Hiện cả khoá sắp mở bán», «Sắp xếp», «Ẩn bộ lọc»,
 * trạng thái «Không có kết quả»). Lọc / sắp xếp CHỈ ở trình duyệt trên danh sách đã nạp (≤ 50 thẻ) — không đổi URL, không `searchParams` (trang giữ ISR).
 * Mọi thẻ có trong HTML lúc dựng nên công cụ tìm kiếm đọc đủ danh sách. Giá chỉ là dữ liệu đưa vào (đã định dạng ở server); thẻ KHÔNG có nút mua / giỏ.
 */
import { X } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { THAM_SO_DANH_MUC } from "@/lib/public/khoa-online-url";
import { The } from "./the";
import "./pub3-loc.css";

export type TheLoc = {
  id: string;
  href: string;
  ten: string;
  /** Dòng phụ dưới tên: «Lớp 2–4 · 12 bài · 3 bài học thử». */
  meta: string;
  gia: { hien: string; goc: string | null; so: number } | null;
  /** Chữ thay cho giá khi `gia === null`. */
  nhanKhongGia: string;
  nhan: string | null;
  danhMuc: string | null;
  /** Slug danh mục — để `?danh-muc=<slug>` (liên kết từ bảng xổ «Khoá online» của header) chọn sẵn đúng danh mục. */
  danhMucSlug?: string | null;
  /** URL ảnh bìa công khai (binding đã giải); vắng ⇒ khung giữ chỗ. */
  anhUrl?: string | null;
  lopTu: number | null;
  lopDen: number | null;
  sapMo: boolean;
  thuTu: number;
};

const LOP = [
  { id: "1-3", nhan: "Lớp 1–3", tu: 1, den: 3 },
  { id: "4-5", nhan: "Lớp 4–5", tu: 4, den: 5 },
  { id: "6-9", nhan: "Lớp 6–9", tu: 6, den: 9 },
] as const;
const GIA = [
  { id: "duoi-500", nhan: "Dưới 500.000đ", ok: (g: number) => g < 500_000 },
  { id: "500-1000", nhan: "500.000đ – 1.000.000đ", ok: (g: number) => g >= 500_000 && g <= 1_000_000 },
  { id: "tren-1000", nhan: "Trên 1.000.000đ", ok: (g: number) => g > 1_000_000 },
] as const;
const SAP_XEP = [
  { id: "pho-bien", nhan: "Phổ biến" },
  { id: "gia-tang", nhan: "Giá thấp đến cao" },
  { id: "gia-giam", nhan: "Giá cao đến thấp" },
] as const;

/** Điện thoại (< 640px): bộ lọc MẶC ĐỊNH đóng (Figma có trạng thái riêng «Mobile ▸ Bộ lọc»). Máy chủ coi là rộng ⇒ HTML mở; CSS ẩn trước khi JS chạy (`data-mac-dinh`). */
const MAN_NHO = "(max-width: 639.98px)";
const theoDoiManNho = (cb: () => void) => {
  const m = window.matchMedia(MAN_NHO);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};

/**
 * Đọc `?danh-muc=<slug>` và chọn sẵn danh mục đó. Đứng trong `<Suspense>` riêng nên trang vẫn dựng tĩnh (ISR) — chỉ phần này chạy ở trình duyệt.
 * Theo dõi thay đổi URL (đang ở `/khoa-online` mà bấm danh mục khác trên header ⇒ đổi lọc; bấm «Tất cả khoá online» ⇒ bỏ lọc danh mục).
 * Slug không khớp thẻ nào ⇒ không lọc (không bịa danh mục).
 */
function ChonDanhMucTuUrl({ the, dat }: { the: TheLoc[]; dat: (x: string[]) => void }) {
  // `null` ngoài bộ định tuyến App Router (test, trang cũ) ⇒ coi như không có tham số.
  const slug = (useSearchParams() as URLSearchParams | null)?.get(THAM_SO_DANH_MUC) ?? null;
  useEffect(() => {
    const ten = slug ? the.find((t) => t.danhMucSlug === slug)?.danhMuc : null;
    dat(ten ? [ten] : []);
  }, [slug, the, dat]);
  return null;
}

const giaoLop = (t: TheLoc, tu: number, den: number) => t.lopTu !== null && t.lopDen !== null && t.lopTu <= den && t.lopDen >= tu;

export function LocThe({ the, nhanDonVi = "khoá", coBoLoc = true }: { the: TheLoc[]; nhanDonVi?: string; coBoLoc?: boolean }) {
  const [chon, setChon] = useState<boolean | null>(null); // null = chưa bấm ⇒ theo mặc định của màn hình
  const manNho = useSyncExternalStore(theoDoiManNho, () => window.matchMedia(MAN_NHO).matches, () => false);
  const hienLoc = chon ?? !manNho;
  const [dm, setDm] = useState<string[]>([]);
  const [lop, setLop] = useState<string[]>([]);
  const [gia, setGia] = useState<string[]>([]);
  const [hienSapMo, setHienSapMo] = useState(true);
  const [sapXep, setSapXep] = useState<(typeof SAP_XEP)[number]["id"]>("pho-bien");

  const danhMuc = useMemo(() => [...new Set(the.flatMap((t) => (t.danhMuc ? [t.danhMuc] : [])))], [the]);
  const dem = {
    dm: (v: string) => the.filter((t) => t.danhMuc === v).length,
    lop: (id: string) => the.filter((t) => giaoLop(t, LOP.find((l) => l.id === id)!.tu, LOP.find((l) => l.id === id)!.den)).length,
    gia: (id: string) => the.filter((t) => t.gia && GIA.find((g) => g.id === id)!.ok(t.gia.so)).length,
  };

  const ds = useMemo(() => {
    const loc = the.filter((t) => {
      if (!hienSapMo && t.sapMo) return false;
      if (dm.length && (!t.danhMuc || !dm.includes(t.danhMuc))) return false;
      if (lop.length && !lop.some((id) => giaoLop(t, LOP.find((l) => l.id === id)!.tu, LOP.find((l) => l.id === id)!.den))) return false;
      if (gia.length && !(t.gia && gia.some((id) => GIA.find((g) => g.id === id)!.ok(t.gia!.so)))) return false;
      return true;
    });
    const gSo = (t: TheLoc) => t.gia?.so ?? Number.POSITIVE_INFINITY;
    return [...loc].sort((a, b) => (sapXep === "gia-tang" ? gSo(a) - gSo(b) : sapXep === "gia-giam" ? (b.gia?.so ?? -1) - (a.gia?.so ?? -1) : a.thuTu - b.thuTu));
  }, [the, dm, lop, gia, hienSapMo, sapXep]);

  const bat = <T extends string>(ds: T[], v: T, dat: (x: T[]) => void) => dat(ds.includes(v) ? ds.filter((x) => x !== v) : [...ds, v]);
  const datLai = () => {
    setDm([]);
    setLop([]);
    setGia([]);
    setHienSapMo(true);
  };
  const dangLoc = dm.length + lop.length + gia.length > 0 || !hienSapMo;
  // Chip «bộ lọc đang bật» (Figma «SR/Shop Active Filter»): mỗi chip bỏ đúng một lọc; thứ tự = danh mục · lớp · học phí · ẩn sắp mở.
  const chip = [
    ...dm.map((v) => ({ k: `dm:${v}`, nhan: v, bo: () => setDm(dm.filter((x) => x !== v)) })),
    ...lop.map((id) => ({ k: `lop:${id}`, nhan: LOP.find((l) => l.id === id)!.nhan, bo: () => setLop(lop.filter((x) => x !== id)) })),
    ...gia.map((id) => ({ k: `gia:${id}`, nhan: GIA.find((g) => g.id === id)!.nhan, bo: () => setGia(gia.filter((x) => x !== id)) })),
    ...(hienSapMo ? [] : [{ k: "sap-mo", nhan: `Ẩn ${nhanDonVi} sắp mở bán`, bo: () => setHienSapMo(true) }]),
  ];

  const nhomLoc = (tieuDe: string, ten: string, muc: { id: string; nhan: string; dem: number }[], chon: string[], dat: (x: string[]) => void) =>
    muc.length === 0 ? null : (
      <fieldset className="pub-loc-nhom">
        <legend className="pub-loc-nhom-tieu-de pub-t-h4">{tieuDe}</legend>
        {muc.map((m) => (
          <label key={m.id} className="pub-loc-muc pub-t-small" data-trong={m.dem === 0 && !chon.includes(m.id) ? "" : undefined}>
            {/* «Trống» (Figma «Shop Filter Row · Trống»): lọc này không còn kết quả nào ⇒ mờ + không chọn được (trừ khi đang chọn, để còn bỏ được). */}
            <input type="checkbox" name={ten} checked={chon.includes(m.id)} disabled={m.dem === 0 && !chon.includes(m.id)} onChange={() => bat(chon, m.id, dat)} />
            <span className="pub-loc-muc-nhan">{m.nhan}</span>
            <span className="pub-loc-muc-dem" aria-label={`${m.dem} ${nhanDonVi}`}>
              {m.dem}
            </span>
          </label>
        ))}
      </fieldset>
    );

  return (
    <div className="pub-loc">
      {coBoLoc ? (
        <Suspense fallback={null}>
          <ChonDanhMucTuUrl the={the} dat={setDm} />
        </Suspense>
      ) : null}
      <div className="pub-loc-thanh">
        <p className="pub-loc-dem pub-t-small-sb" role="status" aria-live="polite">
          {ds.length} {nhanDonVi}
        </p>
        {coBoLoc ? (
          <button type="button" className="pub-loc-nut-loc pub-t-small-sb" aria-expanded={hienLoc} aria-controls="pub-loc-bo" onClick={() => setChon(!hienLoc)}>
            {hienLoc ? "Ẩn bộ lọc" : "Hiện bộ lọc"}
          </button>
        ) : null}
        <label className="pub-loc-sap-xep pub-t-small">
          <span>Sắp xếp:</span>
          <select value={sapXep} onChange={(e) => setSapXep(e.target.value as typeof sapXep)} className="pub-loc-chon pub-t-small-sb">
            {SAP_XEP.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nhan}
              </option>
            ))}
          </select>
        </label>
      </div>
      {chip.length > 0 ? (
        <ul className="pub-loc-chip-ds" aria-label="Bộ lọc đang bật">
          {chip.map((c) => (
            <li key={c.k}>
              <button type="button" className="pub-loc-chip pub-t-small-sb" onClick={c.bo} aria-label={`Bỏ lọc ${c.nhan}`}>
                <span>{c.nhan}</span>
                <X size={14} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="pub-loc-than" data-loc={coBoLoc && hienLoc ? "mo" : "dong"}>
        {coBoLoc ? (
          <aside id="pub-loc-bo" className="pub-loc-bo" hidden={!hienLoc} data-mac-dinh={chon === null ? "" : undefined} aria-label="Bộ lọc">
            {nhomLoc("DANH MỤC", "dm", danhMuc.map((v) => ({ id: v, nhan: v, dem: dem.dm(v) })), dm, setDm)}
            {nhomLoc("LỚP CỦA CON", "lop", LOP.map((l) => ({ id: l.id, nhan: l.nhan, dem: dem.lop(l.id) })), lop, setLop)}
            {the.some((t) => t.gia) ? nhomLoc("HỌC PHÍ", "gia", GIA.map((g) => ({ id: g.id, nhan: g.nhan, dem: dem.gia(g.id) })), gia, setGia) : null}
            {the.some((t) => t.sapMo) ? (
              <div className="pub-loc-nhom">
                <p className="pub-loc-nhom-tieu-de pub-t-h4">MỞ BÁN</p>
                <label className="pub-loc-gat pub-t-small">
                  <span>Hiện cả {nhanDonVi} sắp mở bán</span>
                  <input type="checkbox" role="switch" checked={hienSapMo} onChange={() => setHienSapMo((v) => !v)} />
                </label>
              </div>
            ) : null}
            {dangLoc ? (
              <button type="button" className="pub-loc-dat-lai pub-t-small-sb" onClick={datLai}>
                Xoá bộ lọc
              </button>
            ) : null}
          </aside>
        ) : null}
        <div className="pub-loc-luoi">
          {ds.length > 0 ? (
            <ul className="pub-loc-ds">
              {ds.map((t) => (
                <li key={t.id} className="pub-loc-the">
                  <The href={t.href} tieuDe={t.ten} moTa={t.meta} anhUrl={t.anhUrl} anhAlt={t.ten} nhan={t.nhan ?? undefined} gia={t.gia ? t.gia.hien : t.nhanKhongGia} giaPhu={t.gia?.goc ?? undefined} />
                </li>
              ))}
            </ul>
          ) : (
            <div className="pub-loc-rong" role="status">
              <p className="pub-t-title">Không có {nhanDonVi} phù hợp</p>
              <p className="pub-t-small">Thử bỏ bớt bộ lọc để xem thêm.</p>
              <button type="button" className="pub-nut pub-nut--phu" onClick={datLai}>
                <span>Xoá bộ lọc</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

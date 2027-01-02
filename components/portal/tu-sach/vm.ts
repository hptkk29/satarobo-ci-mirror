"use client";
/**
 * VIEW-MODEL «Tủ sách gia đình» ở CỔNG PHỤ HUYNH. `tu-sach-cong-view.tsx` chỉ vẽ những gì hook này trả về; kiểu của view = `TuSachCongVm`.
 *
 *  · 20 ebook và sách giáo khoa lấy từ `lib/tu-sach`, ô tìm dùng chung `components/public/tu-sach/tim.ts` với trang công khai.
 *  · Đang tìm ⇒ kết quả trên MỌI chủ đề, mọi lớp (bỏ qua bộ lọc đang chọn). Không tìm ⇒ ebook lọc theo 6 chủ đề, SGK theo lớp và môn.
 *    «Cho con» theo `laSachChoCon`. KHÔNG lọc ebook theo tuổi/lớp: `doiTuong` là chữ tự do, đa số chỉ ghi «Phụ huynh» (ô tìm vẫn khớp chữ đó, vd «lớp 5-9»).
 *  · «Tải» ⇒ `GET /api/portal/tu-sach/tai/<so>` (chỉ cần đăng nhập). Không hỏi thêm email, SĐT hay phường/xã (Owner 29/12/2026, LIB-05).
 *  · «Đọc» ⇒ trình đọc của trang công khai, nạp khi bấm (`doc-ebook.tsx`); đọc không cần phường/xã, như trang công khai.
 *  · Kệ của tài khoản (yêu thích, đã mở, trang đang đọc) ⇒ `dung-ke-sach.ts`.
 *  · Đầu trang (30/12/2026): «Đọc tiếp» chỉ từ trang đang đọc THẬT trên kệ. Gợi ý theo lớp con đã khai; không khai ⇒ gợi ý chung, không gán lớp nào.
 *    Lớp chỉ sắp gợi ý và chọn sẵn ô lớp SGK, mọi sách vẫn mở được.
 *  · Cuốn chọn ở trang công khai (`?sach=` hoặc `lib/tu-sach/sach-dang-chon`): hiện ở đầu trang; ebook thì mở luôn, SGK thì chờ ba mẹ bấm (tab mới).
 */
import { useCallback, useEffect, useRef, useState, type ComponentType, type CSSProperties } from "react";
import { tachTu, timEbook, timSgk } from "@/components/public/tu-sach/tim";
import { sachLenKe } from "@/components/public/tu-sach/v2/bia-sach";
import { ngayVN } from "@/lib/format/thoi-gian-vn";
import type { BoTrongKho } from "@/lib/portal/kho-qua/hop-dong";
import { CHU_DE_EBOOK, EBOOKS, laSachChoCon, type Ebook } from "@/lib/tu-sach/ebook";
import { trangDocTiep, type LoaiSach, type MucKeSach } from "@/lib/tu-sach/ke-sach";
import { REVIEW_SACH } from "@/lib/tu-sach/review";
import { laySachDaChon, type SachChon } from "@/lib/tu-sach/sach-dang-chon";
import { SGK, type Sgk } from "@/lib/tu-sach/sgk";
import type { DocEbookProps } from "./doc-ebook";
import { useKeSach } from "./dung-ke-sach";

export type TuSachCongProps = {
  /** Lớp (1–12) của các con có khai lớp. */
  lopCuaCon: readonly { ten: string; lop: number }[];
  /** Kệ của tài khoản; `null` = lượt này không đọc được ⇒ ẩn nút yêu thích, tìm/đọc/tải vẫn chạy. */
  keSach: readonly MucKeSach[] | null;
  /** Bộ quà Tủ sách trong kho quà, kèm quyền thật của tài khoản; `null` = kho không bày bộ này. */
  boQua: BoTrongKho | null;
  /** Cuốn trên địa chỉ (`?sach=`), máy chủ đã kiểm có trong danh mục. */
  sachChon?: SachChon | null;
};

/** Số cuốn đang đọc đưa lên đầu trang. */
const SO_DOC_TIEP = 2;
const SO_GOI_Y = 3;

/** Trang sẽ mở: trang đang đọc dở trên kệ, không thì trang đầu. */
const trangMo = (m: MucKeSach | undefined, e: Ebook): number => (m?.moLuc ? trangDocTiep(m.trang, e.soTrang) : 1);

/** `"a-b: c; d: e"` → object style của React (thiết kế dựng style bằng chuỗi CSS). */
export function cssSangObject(css: string): CSSProperties {
  const ra: Record<string, string> = {};
  for (const kk of css.split(";")) {
    const i = kk.indexOf(":");
    if (i < 0) continue;
    const ten = kk.slice(0, i).trim();
    const val = kk.slice(i + 1).trim();
    if (!ten || !val) continue;
    ra[ten.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase())] = val;
  }
  return ra as CSSProperties;
}

const LOI_TAI: Readonly<Record<string, string>> = {
  CHUA_CO_TEP: "Cuốn này đang được cập nhật tệp tải về — ba mẹ quay lại sau ít hôm nhé.",
  CHUA_DANG_NHAP: "Phiên đăng nhập đã hết hạn — ba mẹ đăng nhập lại giúp Sata Robo nhé.",
  QUA_NHIEU_LAN: "Bấm hơi nhanh rồi — ba mẹ chờ ít phút rồi thử lại nhé.",
};

export function useTuSachCongVm(p: TuSachCongProps) {
  const [toast, setToast] = useState("");
  const henToast = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (henToast.current) clearTimeout(henToast.current);
  }, []);

  const baoTin = useCallback((t: string) => {
    setToast(t);
    if (henToast.current) clearTimeout(henToast.current);
    henToast.current = setTimeout(() => setToast(""), 4200);
  }, []);

  const tai = async (so: number) => {
    const ebook = EBOOKS.find((e) => e.so === so);
    baoTin("Đang tải “" + (ebook?.tieuDe ?? "sách") + "”");
    try {
      const res = await fetch(`/api/portal/tu-sach/tai/${so}`, { cache: "no-store" });
      const j = (await res.json().catch(() => null)) as { ok?: boolean; url?: string; loi?: string } | null;
      if (res.ok && j?.ok && j.url) {
        window.location.assign(j.url);
        return;
      }
      baoTin(LOI_TAI[j?.loi ?? ""] ?? "Chưa tải được lúc này — ba mẹ thử lại giúp Sata Robo nhé.");
    } catch {
      baoTin("Mạng đang chập chờn — ba mẹ thử lại giúp Sata Robo nhé.");
    }
  };

  // ----- kệ của tài khoản -----
  const ke = useKeSach(p.keSach, baoTin);
  const muc = (loai: LoaiSach, khoa: string) => ke.muc.find((m) => m.loai === loai && m.khoa === khoa);
  const tim = (loai: LoaiSach, khoa: string, ten: string) =>
    ke.dungDuoc
      ? { on: !!muc(loai, khoa)?.yeuThichLuc, dangLuu: ke.dangLuu.has(`${loai}:${khoa}`), nhan: `Yêu thích ${ten}`, bam: () => void ke.doiYeuThich(loai, khoa) }
      : null;

  // ----- trình đọc: nạp mã + CSS khi bấm «Đọc»; mạng hỏng thì báo bằng lời, trang vẫn nguyên -----
  const [Doc, setDoc] = useState<ComponentType<DocEbookProps> | null>(null);
  const [moDoc, setMoDoc] = useState<{ ebook: Ebook; trang: number; lan: number } | null>(null);
  const [dangMo, setDangMo] = useState<number | null>(null);
  const nutMo = useRef<HTMLElement | null>(null);
  const doc = async (e: Ebook, trang: number) => {
    if (dangMo !== null) return;
    nutMo.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setDangMo(e.so);
    try {
      const m = await import("./doc-ebook");
      setDoc(() => m.DocEbook);
      setMoDoc((c) => ({ ebook: e, trang, lan: (c?.lan ?? 0) + 1 }));
    } catch {
      baoTin("Chưa mở được trình đọc. Ba mẹ kiểm tra mạng rồi bấm lại nhé.");
    } finally {
      setDangMo(null);
    }
  };
  const dongDoc = () => {
    setMoDoc(null);
    nutMo.current?.focus();
  };

  const theEbook = (e: Ebook) => {
    const tiep = trangMo(muc("ebook", String(e.so)), e);
    return {
      khoa: String(e.so),
      bia: `/tu-sach/bia/${e.so}.jpg`,
      ten: e.tieuDe,
      thong: `${e.chuDe} · ${e.doiTuong} · ${e.soTrang} trang`,
      dongDoc: tiep > 1 ? `Đang đọc trang ${tiep}/${e.soTrang}` : null,
      nutDoc: tiep > 1 ? "Đọc tiếp" : "Đọc",
      nhanDoc: tiep > 1 ? `Đọc tiếp ${e.tieuDe}, trang ${tiep}` : `Đọc ${e.tieuDe}`,
      dangMo: dangMo === e.so,
      doc: () => void doc(e, tiep),
      taiNhan: "Tải " + e.tieuDe,
      tai: () => void tai(e.so),
      tim: tim("ebook", String(e.so), e.tieuDe),
    };
  };
  const theSgk = (s: Sgk) => {
    const ten = s.ten + (s.tap ? " – " + s.tap : "");
    const mo = muc("sgk", s.id)?.moLuc;
    return {
      khoa: s.id,
      ten,
      phu: `Lớp ${s.lop} · ${s.mon}${s.phu ? " · " + s.phu : ""}`,
      dongMo: mo ? `Đã mở ngày ${ngayVN(new Date(mo)).split("-").reverse().slice(0, 2).join("/")}` : null,
      nhan: "Mở " + ten + " trên trang NXB Giáo dục (tab mới)",
      chu: s.mon.charAt(0),
      url: s.url,
      mo: () => void ke.ghiMoSgk(s.id),
      tim: tim("sgk", s.id, ten),
    };
  };
  type The = { loai: "ebook"; the: ReturnType<typeof theEbook> } | { loai: "sgk"; the: ReturnType<typeof theSgk> };
  /** Các cuốn trên kệ có mốc `cot`, mới nhất trước. */
  const xep = (cot: "moLuc" | "yeuThichLuc"): The[] =>
    ke.muc
      .filter((m) => m[cot] !== null)
      .sort((a, b) => b[cot]!.localeCompare(a[cot]!))
      .flatMap((m): The[] => {
        const e = m.loai === "ebook" ? EBOOKS.find((x) => String(x.so) === m.khoa) : undefined;
        const s = m.loai === "sgk" ? SGK.find((x) => x.id === m.khoa) : undefined;
        return e ? [{ loai: "ebook", the: theEbook(e) }] : s ? [{ loai: "sgk", the: theSgk(s) }] : [];
      });

  // ----- đầu trang: cuốn vừa chọn, đọc tiếp, gợi ý -----
  /** Thẻ gọn: bìa, tên, một nút mở đọc. */
  const gon = (e: Ebook) => {
    const trang = trangMo(muc("ebook", String(e.so)), e);
    return { khoa: String(e.so), ten: e.tieuDe, bia: `/tu-sach/bia/${e.so}.jpg`, trang, soTrang: e.soTrang, dangMo: dangMo === e.so, doc: () => void doc(e, trang) };
  };
  const docTiep = ke.muc
    .filter((m) => m.loai === "ebook" && m.moLuc !== null)
    .sort((a, b) => b.moLuc!.localeCompare(a.moLuc!))
    .flatMap((m) => {
      const e = EBOOKS.find((x) => String(x.so) === m.khoa);
      return e && trangMo(m, e) > 1 ? [gon(e)] : [];
    })
    .slice(0, SO_DOC_TIEP);
  const lopKhai = [...new Set(p.lopCuaCon.map((c) => c.lop))];
  const goiYLop = lopKhai.map((l) => ({ lop: l, sach: sachLenKe(l, SO_GOI_Y).map(theSgk) }));
  const goiYChung = lopKhai.length ? [] : REVIEW_SACH.flatMap((r) => EBOOKS.filter((e) => e.so === r.so)).map(gon);

  const [chon, setChon] = useState<SachChon | null>(null);
  const daLayChon = useRef(false);
  useEffect(() => {
    if (daLayChon.current) return;
    daLayChon.current = true;
    const daLuu = laySachDaChon(); // đọc (và xoá) cả khi địa chỉ đã có mã, để lượt sau không mở lại cuốn cũ
    const s = p.sachChon ?? daLuu;
    if (!s) return;
    setChon(s);
    const e = s.loai === "ebook" ? EBOOKS.find((x) => String(x.so) === s.khoa) : undefined;
    if (e) void doc(e, trangMo(muc("ebook", s.khoa), e));
    // Chỉ chạy lúc vào trang: `daLayChon` canh cả lượt chạy lại của StrictMode; `doc`/`muc` dựng mới mỗi lượt vẽ nên không đưa vào deps.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const ebookChon = chon?.loai === "ebook" ? EBOOKS.find((e) => String(e.so) === chon.khoa) : undefined;
  const sgkChon = chon?.loai === "sgk" ? SGK.find((s) => s.id === chon.khoa) : undefined;

  // ----- tìm và lọc -----
  const [q, setQ] = useState("");
  const [lop, setLop] = useState<number | null>(p.lopCuaCon[0]?.lop ?? null);
  const [monChon, setMon] = useState("");
  const [chuDe, setChuDe] = useState<string>("all");
  const tu = tachTu(q);
  const dangTim = tu.length > 0;

  const theoLop = SGK.filter((s) => lop === null || s.lop === lop);
  const monDs = [...new Set(theoLop.map((s) => s.mon))].sort((a, b) => a.localeCompare(b, "vi"));
  const mon = monDs.includes(monChon) ? monChon : ""; // lớp mới không có môn đang chọn ⇒ về mọi môn

  return {
    soSach: EBOOKS.length,
    chonEbook: ebookChon ? gon(ebookChon) : null,
    chonSgk: sgkChon ? theSgk(sgkChon) : null,
    docTiep,
    goiYLop,
    goiYChung,
    q,
    doiQ: setQ,
    dangTim,
    loc: [["all", "Tất cả"] as const, ["ba-me", "Cho ba mẹ"] as const, ["con", "Cho con"] as const, ...CHU_DE_EBOOK.map((c) => [c, c] as const)].map(([k, ten]) => ({ ten, on: k === chuDe, bam: () => setChuDe(k) })),
    eb: (dangTim ? timEbook(tu) : EBOOKS.filter((e) => chuDe === "all" || (chuDe === "con" ? laSachChoCon(e) : chuDe === "ba-me" ? !laSachChoCon(e) : e.chuDe === chuDe))).map(theEbook),
    lop,
    lops: [null, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((v) => ({ ten: v === null ? "Mọi lớp" : `Lớp ${v}`, on: v === lop, bam: () => setLop(v) })),
    tat: p.lopCuaCon.map((c) => ({ ten: `Lớp của ${c.ten} (lớp ${c.lop})`, on: c.lop === lop, bam: () => setLop(c.lop) })),
    mon,
    monDs,
    chonMon: setMon,
    sach: (dangTim ? timSgk(tu) : theoLop.filter((s) => !mon || s.mon === mon)).map(theSgk),
    /** Đổi bộ lọc hoặc từ khoá ⇒ danh sách dài thu gọn lại. */
    khoaLoc: `${q}|${lop}|${mon}`,
    coKe: ke.dungDuoc,
    ganDay: xep("moLuc"),
    yeuThich: xep("yeuThichLuc"),
    boQua: p.boQua,
    Doc,
    moDoc,
    dongDoc,
    luuTrang: ke.dungDuoc ? ke.ghiTrang : null,
    toast,
    coToast: toast !== "",
  };
}

export type TuSachCongVm = ReturnType<typeof useTuSachCongVm>;

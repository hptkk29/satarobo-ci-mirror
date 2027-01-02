"use client";
/**
 * Giao diện «Tủ sách gia đình» trong cổng phụ huynh. Bản đầu (08/11/2026) sinh từ artifact «Cổng Phụ Huynh — Thiết kế lại»; từ 27/12/2026 viết tay
 * theo token màu của cổng (`.portal-v2`) vì đã có tìm kiếm, kệ của tài khoản và trình đọc mà artifact không có. Logic ở `vm.ts`.
 */
import { useState, type ReactNode } from "react";
import { ExternalLink, Heart, Loader2, Search, ShieldCheck, X } from "lucide-react";
import { LoiVaoBoQua } from "./loi-vao-bo-qua";
import type { TuSachCongVm } from "./vm";

type The = TuSachCongVm["ganDay"][number];
type TheEbook = TuSachCongVm["eb"][number];
type TheSgk = TuSachCongVm["sach"][number];
type TheGon = TuSachCongVm["docTiep"][number];

const KHUNG = "flex flex-col gap-4 rounded-[22px] border border-border bg-card p-4 sm:p-5";
const LUOI = "grid grid-cols-[repeat(auto-fill,minmax(min(320px,100%),1fr))] gap-3";
const PHU = "text-sm leading-[21px] text-[var(--sr-ink-muted)]";
const NUT_VIEN = "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-border bg-card px-4 text-sm font-bold text-[var(--sr-purple-text)]";
const NUT_CHINH = "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-[var(--sr-purple,#620c8b)] px-4 text-sm font-bold text-white disabled:opacity-60";
/** Số cuốn hiện trước khi bấm «Xem thêm». */
const TRANG_KE = 6;
const TRANG_SGK = 48;

function ChipLoc({ ten, on, bam }: { ten: string; on: boolean; bam: () => void }) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={on}
      onClick={bam}
      className={`min-h-11 flex-none whitespace-nowrap rounded-full border px-4 text-sm font-semibold ${on ? "border-transparent bg-[var(--sr-purple,#620c8b)] text-white" : "border-border bg-card"}`}
    >
      {ten}
    </button>
  );
}

function NutTim({ tim }: { tim: TheEbook["tim"] }) {
  if (!tim) return null;
  return (
    <button
      type="button"
      aria-pressed={tim.on}
      aria-busy={tim.dangLuu}
      aria-label={tim.nhan}
      disabled={tim.dangLuu}
      onClick={tim.bam}
      className="flex size-11 flex-none items-center justify-center rounded-xl text-[var(--sr-purple-text)] hover:bg-[var(--sr-tint-purple,#f3eaf8)]"
    >
      {tim.dangLuu ? <Loader2 className="size-5 motion-safe:animate-spin" aria-hidden="true" /> : <Heart className={`size-5 ${tim.on ? "fill-current" : ""}`} aria-hidden="true" />}
    </button>
  );
}

function OEbook({ b }: { b: TheEbook }) {
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-border p-3">
      <div className="flex items-start gap-3">
        <img src={b.bia} alt="" width={72} height={96} loading="lazy" className="h-24 w-[72px] flex-none rounded-lg border border-border object-cover" />
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <b className="text-sm leading-5">{b.ten}</b>
          <span className="text-xs leading-[18px] text-[var(--sr-ink-muted)]">{b.thong}</span>
          {b.dongDoc ? <span className="text-xs font-bold text-[var(--sr-orange-text,#a5561a)]">{b.dongDoc}</span> : null}
        </span>
        <NutTim tim={b.tim} />
      </div>
      <div className="mt-auto flex gap-2">
        <button type="button" onClick={b.doc} disabled={b.dangMo} aria-label={b.nhanDoc} className={`${NUT_CHINH} flex-1`}>
          {b.dangMo ? "Đang mở…" : b.nutDoc}
        </button>
        <button type="button" onClick={b.tai} aria-label={b.taiNhan} className={`${NUT_VIEN} flex-1`}>
          Tải PDF
        </button>
      </div>
    </div>
  );
}

function OSgk({ b }: { b: TheSgk }) {
  return (
    <div className="flex items-center gap-1 rounded-2xl border border-border p-1.5">
      <a href={b.url} target="_blank" rel="noopener" aria-label={b.nhan} onClick={b.mo} className="flex min-h-14 min-w-0 flex-1 items-center gap-3 rounded-xl p-1.5 text-foreground no-underline">
        <span
          aria-hidden="true"
          className="flex h-[54px] w-10 flex-none items-center justify-center rounded-l-[3px] rounded-r-lg border-l-4 border-black/20 bg-[var(--sr-tint-orange,#ffe3c4)] font-display text-lg font-extrabold"
        >
          {b.chu}
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <b className="text-[15px] leading-5">{b.ten}</b>
          <span className="text-xs leading-[18px] text-[var(--sr-ink-muted)]">{b.phu}</span>
          {b.dongMo ? <span className="text-xs font-bold text-[var(--sr-orange-text,#a5561a)]">{b.dongMo}</span> : null}
        </span>
        <ExternalLink className="size-4 flex-none text-[var(--sr-purple-text)]" aria-hidden="true" />
      </a>
      <NutTim tim={b.tim} />
    </div>
  );
}

const O = ({ t }: { t: The }) => (t.loai === "ebook" ? <OEbook b={t.the} /> : <OSgk b={t.the} />);

/** Lưới có nút «Xem thêm» khi dài hơn `buoc`. */
function Luoi<T>({ ds, buoc, khoa, ve }: { ds: readonly T[]; buoc: number; khoa: (t: T) => string; ve: (t: T) => ReactNode }) {
  const [hien, setHien] = useState(buoc);
  return (
    <>
      <ul className={LUOI}>
        {ds.slice(0, hien).map((t) => (
          <li key={khoa(t)} className="grid">
            {ve(t)}
          </li>
        ))}
      </ul>
      {ds.length > hien ? (
        <button type="button" onClick={() => setHien(hien + buoc)} className={`${NUT_VIEN} self-center`}>
          Xem thêm ({ds.length - hien} cuốn)
        </button>
      ) : null}
    </>
  );
}

/** Thẻ gọn ở đầu trang: bìa, tên, một dòng, một nút. */
function OGon({ b, dong, nut, nhan }: { b: TheGon; dong: string | null; nut: string; nhan: string }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-border p-3">
      <img src={b.bia} alt="" width={72} height={96} loading="lazy" className="h-24 w-[72px] flex-none rounded-lg border border-border object-cover" />
      <span className="flex min-w-0 flex-1 flex-col items-start gap-1">
        <b className="text-[15px] leading-5">{b.ten}</b>
        {dong ? <span className="text-[13px] leading-[18px] text-[var(--sr-ink-muted)]">{dong}</span> : null}
        <button type="button" onClick={b.doc} disabled={b.dangMo} aria-label={nhan} className={NUT_CHINH}>
          {b.dangMo ? "Đang mở…" : nut}
        </button>
      </span>
    </div>
  );
}

/** «Đọc tiếp» (chỉ khi có trang đang đọc thật) và gợi ý theo lớp con đã khai, hoặc gợi ý chung. Lớp chỉ sắp gợi ý, không giấu sách nào.
 * Mỗi khối trải hết bề ngang: xếp hai cột thì khối ngắn để hở một khoảng lớn (Owner 31/12/2026). */
function DauTu({ vm }: { vm: TuSachCongVm }) {
  return (
    <div className="grid gap-5">
      {vm.docTiep.length > 0 ? (
        <section aria-labelledby="doc-tiep" className={KHUNG}>
          <h2 id="doc-tiep" className="text-xl font-bold leading-7">
            Đọc tiếp
          </h2>
          <ul className={vm.docTiep.length > 1 ? LUOI : "grid"}>
            {vm.docTiep.map((b) => (
              <li key={b.khoa} className="grid">
                <OGon b={b} dong={`Đang ở trang ${b.trang} trên ${b.soTrang}`} nut="Đọc tiếp" nhan={`Đọc tiếp ${b.ten}, trang ${b.trang}`} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {vm.goiYLop.map((n) => (
        <section key={n.lop} aria-labelledby={`hop-lop-${n.lop}`} className={KHUNG}>
          <div className="flex flex-col gap-1">
            <h2 id={`hop-lop-${n.lop}`} className="text-xl font-bold leading-7">
              Hợp với lớp {n.lop}
            </h2>
            <p className={PHU}>Sách giáo khoa theo lớp của con. Sách các lớp khác ở ngay bên dưới.</p>
          </div>
          <ul className={LUOI}>
            {n.sach.map((b) => (
              <li key={b.khoa} className="grid">
                <OSgk b={b} />
              </li>
            ))}
          </ul>
        </section>
      ))}
      {vm.goiYChung.length > 0 ? (
        <section aria-labelledby="nen-mo-truoc" className={KHUNG}>
          <div className="flex flex-col gap-1">
            <h2 id="nen-mo-truoc" className="text-xl font-bold leading-7">
              Nên mở trước
            </h2>
            <p className={PHU}>Gợi ý chung cho gia đình. Ba mẹ chọn lớp ở mục Sách giáo khoa bên dưới để xem đúng sách của con.</p>
          </div>
          <ul className={LUOI}>
            {vm.goiYChung.map((b) => (
              <li key={b.khoa} className="grid">
                <OGon b={b} dong={null} nut="Mở đọc" nhan={`Mở đọc ${b.ten}`} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

/** Cuốn ba mẹ vừa chọn ở trang giới thiệu. SGK mở tab mới nên phải tự bấm. */
function SachVuaChon({ vm }: { vm: TuSachCongVm }) {
  if (!vm.chonEbook && !vm.chonSgk) return null;
  return (
    <section aria-labelledby="sach-vua-chon" className={KHUNG}>
      <h2 id="sach-vua-chon" className="text-xl font-bold leading-7">
        Cuốn ba mẹ vừa chọn
      </h2>
      {vm.chonEbook ? <OGon b={vm.chonEbook} dong={null} nut="Mở đọc" nhan={`Mở đọc ${vm.chonEbook.ten}`} /> : null}
      {vm.chonSgk ? <OSgk b={vm.chonSgk} /> : null}
    </section>
  );
}

const khoaThe = (t: The) => `${t.loai}:${t.the.khoa}`;

function KeCuaNha({ vm }: { vm: TuSachCongVm }) {
  if (!vm.coKe) {
    return <p className={`${KHUNG} ${PHU}`}>Lượt này chưa mở được mục yêu thích và đã mở gần đây. Ba mẹ vẫn tìm, đọc và tải sách như thường.</p>;
  }
  return (
    <section aria-labelledby="ke-cua-nha" className={KHUNG}>
      <h2 id="ke-cua-nha" className="text-xl font-bold leading-7">
        Kệ sách của ba mẹ
      </h2>
      {vm.ganDay.length === 0 && vm.yeuThich.length === 0 ? (
        <p className={PHU}>Kệ còn trống. Bấm hình trái tim ở cuốn hay dùng để cất vào đây. Cuốn ba mẹ mở cũng tự hiện ở mục này.</p>
      ) : null}
      {vm.ganDay.length > 0 ? (
        <div className="flex flex-col gap-3">
          <h3 className="text-base font-bold">Đã mở gần đây</h3>
          <Luoi ds={vm.ganDay} buoc={TRANG_KE} khoa={khoaThe} ve={(t) => <O t={t} />} />
        </div>
      ) : null}
      {vm.yeuThich.length > 0 ? (
        <div className="flex flex-col gap-3">
          <h3 className="text-base font-bold">Yêu thích ({vm.yeuThich.length})</h3>
          <Luoi ds={vm.yeuThich} buoc={TRANG_KE} khoa={khoaThe} ve={(t) => <O t={t} />} />
        </div>
      ) : null}
    </section>
  );
}

const veEbook = (b: TheEbook) => <OEbook b={b} />;
const veSgk = (b: TheSgk) => <OSgk b={b} />;
const khoaCua = (b: { khoa: string }) => b.khoa;

function KetQuaTim({ vm }: { vm: TuSachCongVm }) {
  const trong = vm.eb.length === 0 && vm.sach.length === 0;
  return (
    <section aria-labelledby="ket-qua-tim" className={KHUNG}>
      <div className="flex flex-col gap-1">
        <h2 id="ket-qua-tim" className="text-xl font-bold leading-7">
          Kết quả tìm “{vm.q.trim()}”
        </h2>
        <p className={PHU} aria-live="polite">
          {trong ? "Chưa có cuốn nào khớp. Ba mẹ thử tên môn kèm lớp, ví dụ “toán 5”, hoặc bớt vài chữ." : `${vm.eb.length} cẩm nang, ${vm.sach.length} sách giáo khoa, tìm trong mọi chủ đề và mọi lớp.`}
        </p>
      </div>
      {vm.eb.length > 0 ? (
        <div className="flex flex-col gap-3">
          <h3 className="text-base font-bold">Cẩm nang</h3>
          <Luoi ds={vm.eb} buoc={vm.soSach} khoa={khoaCua} ve={veEbook} />
        </div>
      ) : null}
      {vm.sach.length > 0 ? (
        <div className="flex flex-col gap-3">
          <h3 className="text-base font-bold">Sách giáo khoa (mở ở trang NXB Giáo dục)</h3>
          <Luoi key={vm.khoaLoc} ds={vm.sach} buoc={TRANG_SGK} khoa={khoaCua} ve={veSgk} />
        </div>
      ) : null}
      {trong ? (
        <button type="button" onClick={() => vm.doiQ("")} className={`${NUT_VIEN} self-start`}>
          Xoá ô tìm
        </button>
      ) : null}
    </section>
  );
}

export function TuSachCongView({ vm }: { vm: TuSachCongVm }) {
  const { Doc, moDoc } = vm;
  return (
    <div className="mx-auto flex w-full max-w-[1160px] flex-col gap-5">
      <header className="flex flex-col gap-1.5">
        <span className="self-start rounded-full bg-[var(--sr-success-bg,#e3f3ea)] px-2.5 py-1 text-xs font-bold text-[var(--sr-success,#1d7a46)]">MIỄN PHÍ CHO CẢ NHÀ</span>
        <h1 className="font-display text-[28px] font-extrabold leading-[34px] sm:text-[32px] sm:leading-[38px]">Tủ sách gia đình</h1>
        <p className="max-w-[760px] text-[15px] leading-[23px] text-[var(--sr-ink-muted)]">
          {vm.soSach} cẩm nang do Ban Đào tạo Sata Robo soạn, đọc ngay tại đây hoặc tải về. Sách giáo khoa lớp 1 đến 12 mở miễn phí trên trang chính thức của NXB Giáo dục Việt Nam.
        </p>
      </header>

      <div role="search" className="relative">
        <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-[var(--sr-ink-muted)]" aria-hidden="true" />
        <input
          type="text"
          inputMode="search"
          enterKeyHint="search"
          autoComplete="off"
          maxLength={80}
          value={vm.q}
          onChange={(e) => vm.doiQ(e.target.value)}
          aria-label="Tìm cẩm nang và sách giáo khoa"
          placeholder="Tìm sách, ví dụ: toán 5"
          className="h-[52px] w-full rounded-2xl border border-border bg-card pl-12 pr-14 text-base"
        />
        {vm.q ? (
          <button type="button" onClick={() => vm.doiQ("")} aria-label="Xoá ô tìm" className="absolute right-1 top-1 flex size-11 items-center justify-center rounded-xl text-[var(--sr-ink-muted)]">
            <X className="size-5" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      {Doc && moDoc ? <Doc key={moDoc.lan} ebook={moDoc.ebook} trangDau={moDoc.trang} onDong={vm.dongDoc} luuTrang={vm.luuTrang} /> : null}

      {vm.dangTim ? (
        <KetQuaTim vm={vm} />
      ) : (
        <>
          <SachVuaChon vm={vm} />
          <DauTu vm={vm} />
          <KeCuaNha vm={vm} />

          <section aria-labelledby="cam-nang" className={KHUNG}>
            <div className="flex flex-col gap-1">
              <h2 id="cam-nang" className="text-xl font-bold leading-7">
                Cẩm nang cho ba mẹ và con
              </h2>
              <p className={PHU}>{vm.soSach} cuốn do Ban Đào tạo Sata Robo soạn. Đọc trên web, tải miễn phí, in được.</p>
            </div>
            <div role="tablist" aria-label="Lọc theo người đọc và chủ đề" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
              {vm.loc.map((l) => (
                <ChipLoc key={l.ten} {...l} />
              ))}
            </div>
            <Luoi ds={vm.eb} buoc={vm.soSach} khoa={khoaCua} ve={veEbook} />
          </section>

          {vm.boQua ? <LoiVaoBoQua bo={vm.boQua} /> : null}

          <section aria-labelledby="sach-giao-khoa" className={KHUNG}>
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <h2 id="sach-giao-khoa" className="text-xl font-bold leading-7">
                Sách giáo khoa {vm.lop === null ? "lớp 1–12" : `lớp ${vm.lop}`}
              </h2>
              <div className="flex flex-wrap gap-2">
                {vm.tat.map((t) => (
                  <button
                    key={t.ten}
                    type="button"
                    aria-pressed={t.on}
                    onClick={t.bam}
                    className={`min-h-11 rounded-xl border px-3 text-[13px] font-bold ${t.on ? "border-[var(--sr-orange,#fe8f2d)] bg-[var(--sr-tint-orange,#ffe3c4)]" : "border-border bg-card"}`}
                  >
                    {t.ten}
                  </button>
                ))}
              </div>
            </div>
            <div role="tablist" aria-label="Chọn lớp" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
              {vm.lops.map((l) => (
                <ChipLoc key={l.ten} {...l} />
              ))}
            </div>
            <label className="flex max-w-[360px] flex-col gap-1.5 text-sm font-semibold">
              Môn học
              <select value={vm.mon} onChange={(e) => vm.chonMon(e.target.value)} className="h-12 w-full rounded-xl border border-border bg-card px-3 text-base font-normal">
                <option value="">Mọi môn</option>
                {vm.monDs.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </label>
            <p className={PHU} aria-live="polite">
              {vm.sach.length} cuốn. Bấm vào sách để mở ở tab mới.
            </p>
            <Luoi key={vm.khoaLoc} ds={vm.sach} buoc={TRANG_SGK} khoa={khoaCua} ve={veSgk} />
            <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-[var(--sr-tint-purple,#f3eaf8)] p-4">
              <ShieldCheck className="size-6 flex-none text-[var(--sr-purple-text)]" aria-hidden="true" />
              <p className="min-w-0 flex-[1_1_280px] text-sm leading-[21px]">
                <b>Vì sao mở sang trang khác?</b> Sách giáo khoa thuộc bản quyền của NXB Giáo dục Việt Nam. Sata Robo không lưu, không đăng lại sách, chỉ dẫn ba mẹ tới đúng cuốn trên trang chính thức taphuan.nxbgd.vn.
              </p>
              <a href="https://taphuan.nxbgd.vn" target="_blank" rel="noopener" className={`${NUT_VIEN} no-underline`}>
                Mở trang NXB
                <ExternalLink className="size-4" aria-hidden="true" />
              </a>
            </div>
          </section>
        </>
      )}
    </div>
  );
}

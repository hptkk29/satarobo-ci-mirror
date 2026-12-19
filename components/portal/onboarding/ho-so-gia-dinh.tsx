"use client";

import { useState, useTransition } from "react";
import { LOP_CHON, NHAN_VAI_CHU_SO, TEN_TOI_DA, TRAN_CON, TUOI_LON_NHAT, TUOI_NHO_NHAT, VAI_CHU_SO, type VaiChuSo } from "@/lib/portal/gia-dinh/thuan";

/**
 * FA W5 / M2 — Onboarding bước 2/2: «Hoàn thiện hồ sơ gia đình» (Portal Design System: nền sáng, nhấn cam, khối bo tròn, nút ≥ 44px, 375px trước).
 * THUẦN trình bày: không import action nào — trang thật truyền `luu = luuHoSoGiaDinhAction`; trang xem trước truyền hàm giả (KHÔNG ghi gì).
 * Không hỏi SĐT/email (chỉ hiện chữ «đã xác minh»). Ô tự điền sửa được. «Để sau» không chặn quyền lợi (bước 2 không bắt buộc).
 * Không đặt dữ liệu của con vào URL/log/localStorage.
 */
const inputCls = "w-full rounded-lg border border-neutral-300 bg-white px-3 py-2.5 text-base focus:border-orange-400 focus:outline-none";
const nhanCls = "mb-1 block text-sm font-medium text-neutral-800";
const nutChinhCls = "w-full min-h-11 rounded-lg bg-orange-500 px-4 py-2 font-semibold text-white disabled:opacity-50";
const nutPhuCls = "inline-flex w-full min-h-11 items-center justify-center rounded-lg border border-neutral-300 bg-white px-4 py-2 font-medium text-neutral-700";

export type DongConForm = {
  khoa: string;
  id: string | null;
  hocVienId: string | null;
  ten: string;
  tuoi: number | null;
  lop: string | null;
  nguon: "so" | "hoc-vien" | "disc" | "moi";
};
export type KhoiTaoHoSoGiaDinh = {
  hoTen: string;
  diaChi: string;
  vaiTro: VaiChuSo | null;
  daXacMinhSdt: boolean;
  daXacMinhEmail: boolean;
  con: readonly DongConForm[];
};
/** `ids` (nếu có): khoá dòng → id thành viên đã lưu. Form nạp lại để lần bấm Lưu sau là cập nhật theo id, không tạo con trùng. */
export type KetQuaLuuForm = { ok: true; ids?: Readonly<Record<string, string>> } | { ok: false; error: string };

const NHAN_NGUON: Record<DongConForm["nguon"], string> = {
  so: "",
  "hoc-vien": "Lấy từ hồ sơ học viên",
  disc: "Lấy từ bài DISC của ba mẹ",
  moi: "",
};

export function HoSoGiaDinh({
  khoiTao,
  luu,
  khiXong,
  boQuaHref,
  xemTruoc = false,
  idTienTo = "",
}: {
  khoiTao: KhoiTaoHoSoGiaDinh;
  luu: (input: unknown) => Promise<KetQuaLuuForm>;
  khiXong: () => void;
  boQuaHref: string;
  xemTruoc?: boolean;
  /** Tiền tố id ô nhập — trang xem trước hiện hai bản cạnh nhau nên id phải khác nhau. */
  idTienTo?: string;
}) {
  const [pending, startTransition] = useTransition();
  const [hoTen, datHoTen] = useState(khoiTao.hoTen);
  const [diaChi, datDiaChi] = useState(khoiTao.diaChi);
  const [vaiTro, datVaiTro] = useState<VaiChuSo | "">(khoiTao.vaiTro ?? "");
  const [con, datCon] = useState<DongConForm[]>([...khoiTao.con]);
  const [dem, datDem] = useState(0);
  const [loi, datLoi] = useState<string | null>(null);

  const capNhat = (khoa: string, v: Partial<DongConForm>) => datCon((ds) => ds.map((c) => (c.khoa === khoa ? { ...c, ...v } : c)));
  function themCon() {
    if (con.length >= TRAN_CON) return;
    datCon((ds) => [...ds, { khoa: `moi:${dem}`, id: null, hocVienId: null, ten: "", tuoi: null, lop: null, nguon: "moi" }]);
    datDem((n) => n + 1);
  }

  function nop(e: React.FormEvent) {
    e.preventDefault();
    if (vaiTro === "") {
      datLoi("Hãy chọn ba/mẹ là ai trong gia đình.");
      return;
    }
    datLoi(null);
    startTransition(async () => {
      const r = await luu({
        hoTen,
        diaChi: diaChi.trim() === "" ? null : diaChi,
        vaiTro,
        con: con.map((c) => ({ khoa: c.khoa, id: c.id, hocVienId: c.hocVienId, ten: c.ten, tuoi: c.tuoi, lop: c.lop })),
      });
      if (r.ok) {
        const ids = r.ids;
        if (ids) datCon((ds) => ds.map((c) => (ids[c.khoa] ? { ...c, id: ids[c.khoa]!, hocVienId: null } : c)));
        khiXong();
      } else datLoi(r.error);
    });
  }

  return (
    <section className="mx-auto w-full max-w-md px-4 py-6" data-testid="onboarding-ho-so-gia-dinh">
      <p className="text-xs font-semibold uppercase tracking-wide text-orange-600">Bước 2/2 · Hồ sơ gia đình</p>
      <h1 className="mt-1 text-xl font-bold text-neutral-900">Hoàn thiện hồ sơ gia đình</h1>
      <p className="mt-2 text-sm text-neutral-600">
        Thông tin này giúp Sata Robo gợi ý hoạt động phù hợp với từng bạn nhỏ. Ba mẹ có thể bổ sung sau — không ảnh hưởng quyền lợi đã nhận.
      </p>
      {khoiTao.daXacMinhSdt || khoiTao.daXacMinhEmail ? (
        <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-800" data-testid="onboarding-da-xac-minh">
          {[khoiTao.daXacMinhSdt ? "Số điện thoại" : null, khoiTao.daXacMinhEmail ? "Email" : null].filter(Boolean).join(" và ")} đã được xác minh — không cần nhập lại.
        </p>
      ) : null}
      {xemTruoc ? (
        <p className="mt-3 rounded-lg border border-dashed border-neutral-300 bg-neutral-50 px-3 py-2 text-xs text-neutral-600" data-testid="onboarding-xem-truoc-nhan">
          Bản xem trước — dữ liệu giả, không lưu gì.
        </p>
      ) : null}

      <form onSubmit={nop} className="mt-5 space-y-5" noValidate>
        <fieldset className="space-y-4">
          <legend className="sr-only">Thông tin ba/mẹ</legend>
          <div>
            <label htmlFor={`${idTienTo}gd-ho-ten`} className={nhanCls}>
              Họ và tên ba/mẹ
            </label>
            <input id={`${idTienTo}gd-ho-ten`} className={inputCls} value={hoTen} onChange={(e) => datHoTen(e.target.value)} maxLength={80} required autoComplete="name" />
          </div>
          <div>
            <label htmlFor={`${idTienTo}gd-vai-tro`} className={nhanCls}>
              Ba/mẹ là
            </label>
            <select id={`${idTienTo}gd-vai-tro`} className={inputCls} value={vaiTro} onChange={(e) => datVaiTro(e.target.value as VaiChuSo | "")} required>
              <option value="">Chọn…</option>
              {VAI_CHU_SO.map((v) => (
                <option key={v} value={v}>
                  {NHAN_VAI_CHU_SO[v]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor={`${idTienTo}gd-dia-chi`} className={nhanCls}>
              Địa chỉ <span className="font-normal text-neutral-500">(có thể bổ sung sau)</span>
            </label>
            <input id={`${idTienTo}gd-dia-chi`} className={inputCls} value={diaChi} onChange={(e) => datDiaChi(e.target.value)} maxLength={200} autoComplete="street-address" />
          </div>
        </fieldset>

        <fieldset className="space-y-3">
          <legend className="text-sm font-semibold text-neutral-900">
            Các bạn nhỏ <span className="font-normal text-neutral-500">(tối đa {TRAN_CON})</span>
          </legend>
          {con.length === 0 ? <p className="text-sm text-neutral-600">Chưa có bạn nhỏ nào — ba mẹ vẫn dùng được cổng bình thường.</p> : null}
          {con.map((c, i) => (
            <div key={c.khoa} className="space-y-3 rounded-xl border border-neutral-200 bg-white p-3" data-testid="onboarding-dong-con">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-neutral-800">Bạn nhỏ {i + 1}</span>
                {c.id === null ? (
                  <button type="button" className="min-h-11 px-2 text-sm text-red-600" onClick={() => datCon((ds) => ds.filter((x) => x.khoa !== c.khoa))} aria-label={`Bỏ bạn nhỏ ${i + 1}`}>
                    Bỏ dòng này
                  </button>
                ) : null}
              </div>
              {NHAN_NGUON[c.nguon] ? <p className="text-xs text-neutral-500">{NHAN_NGUON[c.nguon]} — ba mẹ có thể sửa.</p> : null}
              <div>
                <label htmlFor={`${idTienTo}gd-ten-${c.khoa}`} className={nhanCls}>
                  Tên gọi của con
                </label>
                <input id={`${idTienTo}gd-ten-${c.khoa}`} className={inputCls} value={c.ten} onChange={(e) => capNhat(c.khoa, { ten: e.target.value })} maxLength={TEN_TOI_DA} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor={`${idTienTo}gd-tuoi-${c.khoa}`} className={nhanCls}>
                    Tuổi
                  </label>
                  <input
                    id={`${idTienTo}gd-tuoi-${c.khoa}`}
                    className={inputCls}
                    inputMode="numeric"
                    value={c.tuoi ?? ""}
                    onChange={(e) => {
                      const n = e.target.value.replace(/\D/g, "").slice(0, 2);
                      capNhat(c.khoa, { tuoi: n === "" ? null : Number(n) });
                    }}
                    placeholder={`${TUOI_NHO_NHAT}–${TUOI_LON_NHAT}`}
                  />
                </div>
                <div>
                  <label htmlFor={`${idTienTo}gd-lop-${c.khoa}`} className={nhanCls}>
                    Lớp
                  </label>
                  <select id={`${idTienTo}gd-lop-${c.khoa}`} className={inputCls} value={c.lop ?? ""} onChange={(e) => capNhat(c.khoa, { lop: e.target.value === "" ? null : e.target.value })}>
                    <option value="">Chưa rõ</option>
                    {LOP_CHON.map((l) => (
                      <option key={l.gia} value={l.gia}>
                        {l.nhan}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          ))}
          {con.length < TRAN_CON ? (
            <button type="button" className={nutPhuCls} onClick={themCon}>
              + Thêm bạn nhỏ
            </button>
          ) : null}
        </fieldset>

        {loi ? (
          <p role="alert" className="text-sm text-red-600" data-testid="onboarding-ho-so-loi">
            {loi}
          </p>
        ) : null}
        <div className="space-y-3">
          <button type="submit" className={nutChinhCls} disabled={pending}>
            {pending ? "Đang lưu…" : "Lưu và tiếp tục"}
          </button>
          <a href={boQuaHref} className={nutPhuCls} data-testid="onboarding-de-sau">
            Để sau
          </a>
        </div>
      </form>
    </section>
  );
}

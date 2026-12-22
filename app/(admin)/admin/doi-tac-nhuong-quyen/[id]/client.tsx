"use client";

/**
 * Nút xử lý hồ sơ đối tác: đổi giai đoạn (đích lấy từ luật thuần — server kiểm lại), giao người, ghi chú, giấy tờ (tải lên 2 bước: URL ký → xác minh).
 * Kho chưa cấu hình ⇒ khối giấy tờ báo «chưa cấu hình kho», không có nút tải lên.
 */
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { NHAN_GIAI_DOAN, type GiaiDoan } from "@/lib/doi-tac-nhuong-quyen/thuan";
import { loaiTuMime, TRAN_CO_TEP_DOI_TAC } from "@/lib/doi-tac-nhuong-quyen/tep";
import { doiGiaiDoanAction, ghiChuAction, giaoNguoiAction, xacNhanTaiLenTepAction, xinTaiLenTepAction, xoaTepAction } from "../actions";

type Props = {
  id: string;
  giaiDoan: GiaiDoan;
  dich: GiaiDoan[];
  dangMo: boolean;
  nguoiPhuTrachId: string | null;
  ungVien: { id: string; ten: string }[];
  coQuyenSua: boolean;
  coQuyenTep: boolean;
  khoDaCauHinh: boolean;
  giayTo: { id: string; ten: string; kichThuoc: number; boi: string; luc: string }[];
};

type KetQua = { ok: true } | { ok: false; error: string };

export function HoSoDoiTacClient(p: Props) {
  const router = useRouter();
  const [dang, chay] = useTransition();
  const [lyDo, datLyDo] = useState("");
  const [ghiChu, datGhiChu] = useState("");
  const [nguoi, datNguoi] = useState(p.nguoiPhuTrachId ?? "");
  const tepRef = useRef<HTMLInputElement>(null);

  const goi = (viec: () => Promise<KetQua>, xong: string, sau?: () => void) =>
    chay(async () => {
      const r = await viec();
      if (!r.ok) {
        toast.error(r.error);
        return;
      }
      toast.success(xong);
      sau?.();
      router.refresh();
    });

  const taiLen = async (f: File): Promise<KetQua> => {
    const loai = loaiTuMime(f.type);
    if (!loai) return { ok: false, error: "Chỉ nhận PDF, JPG, PNG, DOCX" };
    if (f.size > TRAN_CO_TEP_DOI_TAC) return { ok: false, error: "Tệp quá lớn (tối đa 15 MB)" };
    const xin = await xinTaiLenTepAction({ id: p.id, tenTep: f.name, loai, kichThuoc: f.size });
    if (!xin.ok) return xin;
    const r = await fetch(xin.url, { method: "PUT", headers: { "Content-Type": xin.mime }, body: f });
    if (!r.ok) return { ok: false, error: "Tải tệp lên kho thất bại — thử lại" };
    return xacNhanTaiLenTepAction({ id: p.id, khoa: xin.khoa, tenTep: f.name, loai });
  };

  return (
    <div className="mt-4 grid gap-4 md:grid-cols-2">
      {p.coQuyenSua ? (
        <section aria-label="Giai đoạn" className="rounded-xl border border-border bg-card p-4 text-sm">
          <h2 className="font-semibold">Chuyển giai đoạn</h2>
          {p.dich.length === 0 ? (
            <p className="mt-2 text-muted-foreground">Hồ sơ đã ký — giai đoạn cuối.</p>
          ) : (
            <>
              {p.dich.includes("TU_CHOI") ? (
                <div className="mt-2">
                  <label htmlFor="ly-do" className="mb-1 block text-xs font-medium">
                    Lý do (bắt buộc khi từ chối)
                  </label>
                  <Textarea id="ly-do" value={lyDo} maxLength={500} onChange={(e) => datLyDo(e.target.value)} />
                </div>
              ) : null}
              <div className="mt-2 flex flex-wrap gap-2">
                {p.dich.map((d) => (
                  <Button
                    key={d}
                    type="button"
                    size="sm"
                    variant={d === "TU_CHOI" ? "outline" : "default"}
                    disabled={dang || (d === "TU_CHOI" && lyDo.trim().length < 5)}
                    onClick={() => goi(() => doiGiaiDoanAction({ id: p.id, den: d, ...(d === "TU_CHOI" ? { lyDo: lyDo.trim() } : {}) }), `Đã chuyển sang «${NHAN_GIAI_DOAN[d]}»`, () => datLyDo(""))}
                  >
                    {d === "MOI" && p.giaiDoan === "TU_CHOI" ? "Mở lại (về Mới)" : `→ ${NHAN_GIAI_DOAN[d]}`}
                  </Button>
                ))}
              </div>
            </>
          )}
        </section>
      ) : null}

      {p.coQuyenSua && p.dangMo ? (
        <section aria-label="Giao người" className="rounded-xl border border-border bg-card p-4 text-sm">
          <h2 className="font-semibold">Người phụ trách</h2>
          <div className="mt-2 flex flex-wrap gap-2">
            <select aria-label="Chọn người phụ trách" value={nguoi} onChange={(e) => datNguoi(e.target.value)} className="h-9 min-w-48 rounded-md border border-border bg-background px-2">
              <option value="">— Chưa giao —</option>
              {p.ungVien.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.ten}
                </option>
              ))}
            </select>
            <Button type="button" size="sm" disabled={dang || nguoi === (p.nguoiPhuTrachId ?? "")} onClick={() => goi(() => giaoNguoiAction({ id: p.id, nguoiId: nguoi || null }), "Đã cập nhật người phụ trách")}>
              Lưu
            </Button>
          </div>
        </section>
      ) : null}

      {p.coQuyenSua ? (
        <section aria-label="Ghi chú" className="rounded-xl border border-border bg-card p-4 text-sm md:col-span-2">
          <h2 className="font-semibold">Thêm ghi chú</h2>
          <Textarea className="mt-2" aria-label="Nội dung ghi chú" value={ghiChu} maxLength={2000} onChange={(e) => datGhiChu(e.target.value)} />
          <Button type="button" size="sm" className="mt-2" disabled={dang || !ghiChu.trim()} onClick={() => goi(() => ghiChuAction({ id: p.id, noiDung: ghiChu }), "Đã thêm ghi chú", () => datGhiChu(""))}>
            Lưu ghi chú
          </Button>
        </section>
      ) : null}

      <section aria-label="Giấy tờ" className="rounded-xl border border-border bg-card p-4 text-sm md:col-span-2">
        <h2 className="font-semibold">Giấy tờ</h2>
        {!p.coQuyenTep ? (
          <p className="mt-2 text-muted-foreground">Chỉ người có quyền giấy tờ đối tác (Quản trị tối cao) mới xem / tải giấy tờ.</p>
        ) : (
          <>
            {!p.khoDaCauHinh ? (
              <p className="mt-2 rounded-md border border-state-warning bg-state-warning-soft p-2" role="status">
                Chưa cấu hình kho giấy tờ riêng tư — chưa tải lên / tải xuống được. Báo người vận hành đặt R2_FRANCHISE_BUCKET_NAME.
              </p>
            ) : (
              <div className="mt-2 flex items-center gap-2">
                <input ref={tepRef} type="file" accept=".pdf,.jpg,.jpeg,.png,.docx" aria-label="Chọn giấy tờ (PDF, JPG, PNG, DOCX ≤ 15 MB)" className="text-sm" />
                <Button
                  type="button"
                  size="sm"
                  disabled={dang}
                  onClick={() => {
                    const f = tepRef.current?.files?.[0];
                    if (!f) {
                      toast.error("Chọn tệp trước");
                      return;
                    }
                    goi(() => taiLen(f), "Đã tải lên giấy tờ", () => {
                      if (tepRef.current) tepRef.current.value = "";
                    });
                  }}
                >
                  Tải lên
                </Button>
              </div>
            )}
            {p.giayTo.length === 0 ? (
              <p className="mt-2 text-muted-foreground">Chưa có giấy tờ.</p>
            ) : (
              <ul className="mt-2 space-y-1">
                {p.giayTo.map((t) => (
                  <li key={t.id} className="flex flex-wrap items-center justify-between gap-2">
                    <span>
                      {p.khoDaCauHinh ? (
                        <a href={`/api/admin/doi-tac-nhuong-quyen/tep/${t.id}`} className="text-primary hover:underline" rel="noopener">
                          {t.ten}
                        </a>
                      ) : (
                        t.ten
                      )}{" "}
                      <span className="text-xs text-muted-foreground">
                        ({Math.ceil(t.kichThuoc / 1024)} KB · {t.boi} · {new Date(t.luc).toLocaleDateString("vi-VN")})
                      </span>
                    </span>
                    <Button type="button" size="sm" variant="outline" disabled={dang} onClick={() => goi(() => xoaTepAction({ id: p.id, tepId: t.id }), "Đã gỡ giấy tờ khỏi hồ sơ")}>
                      Gỡ
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </section>
    </div>
  );
}

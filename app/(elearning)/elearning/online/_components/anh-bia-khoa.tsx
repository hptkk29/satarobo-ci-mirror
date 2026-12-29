"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { ImageIcon, ImageUp, Trash2 } from "lucide-react";
import { datAnhBiaAction } from "../_actions";
import { GOI_Y_O, NUT_CHINH, NUT_NGUY } from "../../_components/ui/dieu-khien";

const TOI_DA_BYTE = 5 * 1024 * 1024;
const NHAN = "image/jpeg,image/png,image/webp";
// Owner 23/12: hai nút cũ (viền `border-input` trên nền thẻ) trông như chữ thường, «hơi mờ». Nút tải/đổi = nút chính (nền đặc);
// nút gỡ = viền đỏ đậm + nền đỏ nhạt để thấy rõ là nút. Chỉ đổi tại ô này, không đụng bộ lớp dùng chung.
const NUT_GO = NUT_NGUY.replace("border-state-danger/40 bg-card", "border-state-danger bg-state-danger-soft");

type KetQuaTai = { ok: true; data: { key: string; url: string } } | { ok: false; error: { message: string } };

/**
 * Ảnh bìa (thumbnail) khoá Online — Owner 22/12/2026. Tải tệp lên `/api/elearning/online/anh-bia` (route sinh khoá kho) rồi LƯU khoá qua
 * `datAnhBiaAction` (audit). Ảnh hiện trên thẻ `/khoa-online` và trang chi tiết khoá. Kiểm ở đây chỉ để báo sớm — server kiểm lại byte đầu tệp.
 */
export function AnhBiaKhoa({ courseId, urlHienTai, tenKhoa }: { courseId: string; urlHienTai: string | null; tenKhoa: string }) {
  const router = useRouter();
  const o = useRef<HTMLInputElement>(null);
  const [dangTai, setDangTai] = useState(false);
  const [dangLuu, chuyen] = useTransition();
  const ban = dangTai || dangLuu;

  const luu = (coverImageKey: string | null, thongBao: string) =>
    chuyen(async () => {
      const r = await datAnhBiaAction({ courseId, coverImageKey });
      if (!r.ok) return void toast.error(r.error.message);
      toast.success(thongBao);
      router.refresh();
    });

  const chon = async (tep: File | undefined) => {
    if (o.current) o.current.value = "";
    if (!tep) return;
    if (!NHAN.split(",").includes(tep.type)) return void toast.error("Chỉ nhận ảnh JPG, PNG hoặc WebP");
    if (tep.size > TOI_DA_BYTE) return void toast.error("Ảnh quá lớn — tối đa 5 MB");
    setDangTai(true);
    try {
      const fd = new FormData();
      fd.set("c", courseId);
      fd.set("file", tep);
      const res = await fetch("/api/elearning/online/anh-bia", { method: "POST", body: fd });
      const r = (await res.json().catch(() => null)) as KetQuaTai | null;
      if (!r?.ok) return void toast.error(r && !r.ok ? r.error.message : "Không tải được ảnh, thử lại sau");
      luu(r.data.key, "Đã cập nhật ảnh bìa");
    } catch {
      toast.error("Không tải được ảnh, kiểm tra mạng rồi thử lại");
    } finally {
      setDangTai(false);
    }
  };

  return (
    <div className="flex flex-col gap-3" data-testid="anh-bia-khoa">
      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg border border-input bg-muted">
        {urlHienTai ? (
          <Image src={urlHienTai} alt={`Ảnh bìa ${tenKhoa}`} fill sizes="320px" unoptimized className="object-cover" />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-muted-foreground">
            <ImageIcon size={28} aria-hidden="true" />
            <span className="text-xs">Chưa có ảnh bìa</span>
          </div>
        )}
      </div>
      <input ref={o} type="file" accept={NHAN} className="sr-only" id={`anh-bia-${courseId}`} aria-label="Chọn ảnh bìa" disabled={ban} onChange={(e) => void chon(e.target.files?.[0])} />
      <div className="flex flex-wrap gap-2">
        <button type="button" className={NUT_CHINH} disabled={ban} onClick={() => o.current?.click()}>
          <ImageUp className="size-4" aria-hidden />
          {dangTai ? "Đang tải ảnh…" : dangLuu ? "Đang lưu…" : urlHienTai ? "Đổi ảnh" : "Tải ảnh lên"}
        </button>
        {urlHienTai ? (
          <button type="button" className={NUT_GO} disabled={ban} onClick={() => luu(null, "Đã gỡ ảnh bìa")}>
            <Trash2 className="size-4" aria-hidden />
            Gỡ ảnh
          </button>
        ) : null}
      </div>
      <p className={GOI_Y_O}>JPG, PNG hoặc WebP, tối đa 5 MB. Nên dùng ảnh ngang tỉ lệ 4:3 (ví dụ 1200×900). Ảnh hiện trên trang «Khoá online» công khai.</p>
    </div>
  );
}

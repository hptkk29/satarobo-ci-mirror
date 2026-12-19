"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { chuyenTrangThai } from "../_actions";
import { NEWS_TRANSITIONS, canGhiChu, type NewsAction, type NewsStatusValue } from "@/lib/news/state-machine";
import type { QuyenTinTuc } from "./trang-thai";

const NHAN: Record<NewsAction, string> = {
  submit: "Gửi duyệt",
  request_changes: "Trả về nháp",
  approve: "Duyệt",
  withdraw_approval: "Rút duyệt",
  publish: "Đăng",
  unpublish: "Gỡ bài",
  archive: "Lưu trữ",
  restore: "Khôi phục",
  delete: "Xoá",
};

const KHOA_QUYEN: Record<string, keyof QuyenTinTuc> = {
  "news:edit": "edit",
  "news:approve": "approve",
  "news:publish": "publish",
  "news:unpublish": "unpublish",
  "news:delete": "delete",
};
const quyenCua = (a: NewsAction): keyof QuyenTinTuc => KHOA_QUYEN[NEWS_TRANSITIONS[a].perm] ?? "delete";

const THU_TU: NewsAction[] = ["submit", "approve", "request_changes", "withdraw_approval", "publish", "unpublish", "archive", "restore", "delete"];

/** Nút chuyển trạng thái theo TRẠNG THÁI + QUYỀN. Chỉ là gợi ý giao diện — server kiểm lại từng thao tác. */
export function NutQuyTrinh({
  id,
  status,
  version,
  quyen,
  chiHienThi,
}: {
  id: string;
  status: NewsStatusValue;
  version: number;
  quyen: QuyenTinTuc;
  /** Chỉ hiện một số thao tác (hàng duyệt). */
  chiHienThi?: NewsAction[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [loi, setLoi] = useState<string | null>(null);
  const [hoiGhiChu, setHoiGhiChu] = useState<NewsAction | null>(null);
  const [ghiChu, setGhiChu] = useState("");

  const hienDuoc = THU_TU.filter(
    (a) => NEWS_TRANSITIONS[a].from.includes(status) && quyen[quyenCua(a)] && (!chiHienThi || chiHienThi.includes(a)),
  );

  function chay(action: NewsAction, note?: string) {
    if (action === "delete" && !confirm("Xoá bài viết này? Bài được chuyển vào Lưu trữ (xoá mềm), có thể khôi phục.")) return;
    setLoi(null);
    start(async () => {
      const r = await chuyenTrangThai({ id, action, note, expectedVersion: version });
      if (!r.ok) {
        setLoi(r.error);
        return;
      }
      setHoiGhiChu(null);
      setGhiChu("");
      router.refresh();
    });
  }

  if (hienDuoc.length === 0) return null;
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {hienDuoc.map((a) => (
          <button
            key={a}
            type="button"
            disabled={pending}
            onClick={() => (canGhiChu(a) ? setHoiGhiChu(a) : chay(a))}
            className={`rounded-lg px-3 py-1.5 text-sm font-bold disabled:opacity-50 ${
              a === "publish" || a === "approve" || a === "submit"
                ? "bg-primary text-white hover:bg-primary-dark"
                : a === "delete"
                  ? "border border-state-danger-soft text-state-danger-ink hover:bg-state-danger-soft"
                  : "border border-border text-foreground hover:bg-muted"
            }`}
          >
            {NHAN[a]}
          </button>
        ))}
      </div>
      {hoiGhiChu && (
        <div className="space-y-2 rounded-lg border border-border bg-muted p-3">
          <label className="block text-sm font-semibold text-foreground">
            Lý do / góp ý <span className="text-state-danger-ink">*</span>
            <textarea
              value={ghiChu}
              onChange={(e) => setGhiChu(e.target.value)}
              rows={3}
              maxLength={2000}
              className="mt-1 w-full rounded-lg border border-border bg-card p-2 text-sm font-normal"
            />
          </label>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={pending || ghiChu.trim().length === 0}
              onClick={() => chay(hoiGhiChu, ghiChu)}
              className="rounded-lg bg-primary px-3 py-1.5 text-sm font-bold text-white disabled:opacity-50"
            >
              {NHAN[hoiGhiChu]}
            </button>
            <button type="button" onClick={() => setHoiGhiChu(null)} className="rounded-lg border border-border px-3 py-1.5 text-sm">
              Huỷ
            </button>
          </div>
        </div>
      )}
      {loi && <p className="text-sm text-state-danger-ink">{loi}</p>}
    </div>
  );
}

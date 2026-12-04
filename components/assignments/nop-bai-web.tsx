"use client";

/**
 * MOBILE-17 (P0) — phần CHUNG của hai ô nộp bài tập (cổng phụ huynh `SubmitForm`, cổng học sinh `HvNopBai`):
 * bản đang viết + `revision` đã thấy + màn xung đột. `revision` chỉ đổi khi máy chủ xác nhận đã nộp, hoặc khi NGƯỜI DÙNG chọn ở màn xung đột —
 * trang làm mới dữ liệu KHÔNG được đổi nó (nếu không, bản cũ đang viết bỗng mang revision mới và đè câm bản của ứng dụng).
 */
import { useCallback, useState } from "react";
import type { UploadedFile } from "@/components/assignments/attachment-upload";
import type { DapAnTheoCau } from "@/components/assignments/lam-bai-cau-hoi";
import type { DapAn } from "@/lib/assignments/lam-bai";
import type { BanBaiNop, KetQuaNopBaiWeb } from "@/lib/lms/ban-nop-web";

export const LOI_CHUA_XAC_NHAN = "Chưa xác nhận được bài đã nộp hay chưa — kiểm tra mạng rồi bấm Nộp lại. Bài đang viết vẫn còn trên màn.";

export function useBanDangViet(y: {
  initialText: string | null;
  initialFiles: UploadedFile[];
  initialAnswers: readonly { questionId: string; dapAn: DapAn }[];
  initialRevision: string | null;
}) {
  const [chu, setChu] = useState(y.initialText ?? "");
  const [tep, setTep] = useState<UploadedFile[]>(y.initialFiles);
  const [dapAn, setDapAn] = useState<DapAnTheoCau>(() => Object.fromEntries(y.initialAnswers.map((a) => [a.questionId, a.dapAn])));
  const [revision, setRevision] = useState(y.initialRevision);
  const [xungDot, setXungDot] = useState<{ loi: string; ban: BanBaiNop } | null>(null);
  const [tepMat, setTepMat] = useState<string[]>([]);
  const [soODangTai, setSoODangTai] = useState(0);
  const baoDangTai = useCallback((busy: boolean) => setSoODangTai((n) => Math.max(0, n + (busy ? 1 : -1))), []);

  /** Phần thân gửi lên máy chủ (form tự gắn `answers`): tệp đã lưu gửi bằng id (máy chủ giữ nguyên dòng), chỉ tệp mới gửi bằng URL. */
  const yeuCau = (allowText: boolean) => ({
    baseRevision: revision,
    textAnswer: allowText ? chu : null,
    giuTepIds: tep.flatMap((f) => (f.fileId ? [f.fileId] : [])),
    files: tep.filter((f) => !f.fileId).map((f) => ({ fileUrl: f.url, fileName: f.name, fileSize: f.size || null, mimeType: f.mime || null })),
  });

  function nhanKetQua(r: KetQuaNopBaiWeb) {
    if (!r.ok) {
      if (r.banDangLuu) setXungDot({ loi: r.error, ban: r.banDangLuu });
      return;
    }
    setRevision(r.revision);
    setXungDot(null);
    setTepMat([]);
    // Tệp vừa nộp đã có dòng trên máy chủ ⇒ gắn id để lần nộp lại GIỮ đúng dòng đó.
    const conLai = [...r.tep];
    setTep((ds) =>
      ds.map((f) => {
        if (f.fileId) return f;
        const i = conLai.findIndex((t) => t.url === f.url && t.name === f.name);
        if (i < 0) return f;
        const [t] = conLai.splice(i, 1);
        return { ...f, fileId: t!.id };
      }),
    );
  }

  function dungBanDangLuu() {
    if (!xungDot) return;
    const { ban } = xungDot;
    setChu(ban.chu);
    setTep(ban.tep.map((t) => ({ url: t.url, name: t.name, size: t.size, mime: t.mime, fileId: t.id })));
    setDapAn(Object.fromEntries(ban.dapAn.map((a) => [a.questionId, a.dapAn])));
    setRevision(ban.revision);
    setTepMat([]);
    setXungDot(null);
  }

  function giuBanDangViet() {
    if (!xungDot) return;
    const con = new Set(xungDot.ban.tep.map((t) => t.id));
    // Tệp «đã lưu» mà máy chủ không còn giữ thì không thể nộp lại bằng id — bỏ khỏi bài trên màn và NÓI RA tên từng tệp.
    setTepMat(tep.filter((f) => f.fileId && !con.has(f.fileId)).map((f) => f.name));
    setTep(tep.filter((f) => !f.fileId || con.has(f.fileId)));
    setRevision(xungDot.ban.revision);
    setXungDot(null);
  }

  return { chu, setChu, tep, setTep, dapAn, setDapAn, xungDot, tepMat, dangTai: soODangTai > 0, baoDangTai, yeuCau, nhanKetQua, dungBanDangLuu, giuBanDangViet };
}

export function XungDotBaiNop({ xungDot, tepMat, onGiu, onDung }: { xungDot: { loi: string; ban: BanBaiNop } | null; tepMat: string[]; onGiu: () => void; onDung: () => void }) {
  if (!xungDot) {
    if (tepMat.length === 0) return null;
    return (
      <p role="alert" className="rounded-lg border border-amber-400 bg-amber-50 p-3 text-sm text-amber-900">
        {tepMat.map((t) => `Tệp ${t} không còn trên bản đang lưu`).join("; ")} nên đã được bỏ khỏi bài trên màn — tải lại tệp đó nếu vẫn muốn nộp.
      </p>
    );
  }
  const { ban } = xungDot;
  return (
    <div role="alert" className="space-y-2 rounded-xl border border-amber-400 bg-amber-50 p-3 text-sm text-amber-900">
      <p className="font-semibold">{xungDot.loi}</p>
      <p>Bài trên màn của em vẫn còn nguyên. Bản đang lưu trên máy chủ:</p>
      <div className="space-y-1 rounded-md bg-white p-2 text-neutral-800">
        <p className="whitespace-pre-wrap break-words">{ban.chu || "(không có phần chữ)"}</p>
        {ban.tep.length > 0 && (
          <ul className="list-disc pl-5">
            {ban.tep.map((t) => (
              <li key={t.id} className="break-all">
                {t.name}
              </li>
            ))}
          </ul>
        )}
        {ban.dapAn.length > 0 && <p>{ban.dapAn.length} câu đã trả lời.</p>}
      </div>
      <p>Nếu giữ bài đang viết rồi bấm Nộp, bản đang lưu ở trên sẽ bị THAY (kể cả tệp không có trong bài trên màn).</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={onGiu} className="min-h-11 rounded-lg bg-orange-700 px-4 py-2 text-sm font-semibold text-white">
          Giữ bài em đang viết
        </button>
        <button type="button" onClick={onDung} className="min-h-11 rounded-lg border border-amber-500 bg-white px-4 py-2 text-sm font-semibold">
          Dùng bản đang lưu
        </button>
      </div>
    </div>
  );
}

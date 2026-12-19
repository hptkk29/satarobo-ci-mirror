"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import { acceptPolicyAction } from "../../_actions";
import { NUT_CHINH, NUT_PHU } from "../../_components/ui/dieu-khien";

/**
 * Nút xác nhận chính sách theo dõi học tập.
 *
 * Câu chữ trên nút và ngay cạnh nút phải nói ĐỦ HỆ QUẢ trước khi bấm — không đẩy
 * xuống một trang trợ giúp. Người bấm "Đồng ý" mà không biết mình đồng ý điều gì
 * thì bản ghi đồng ý đó không có giá trị làm bằng chứng, tức mất đúng thứ nó sinh
 * ra để giữ.
 */
export function AcceptPolicyButton({ version }: { version: string }) {
  const router = useRouter();
  const [dangGui, chuyen] = useTransition();
  const [xong, setXong] = useState(false);
  const [daDoc, setDaDoc] = useState(false);

  if (xong) {
    // ⚠️ KHÔNG bảo người dùng "tải lại trang". Bản trước dừng ở đúng câu đó, và vì
    // không `refresh()` nên đoạn văn phía trên — do máy chủ dựng — vẫn còn nguyên
    // câu "Bạn chưa xác nhận bản nào". Màn hình tự cãi nhau: một dòng nói chưa, dòng
    // ngay dưới nói rồi. E2E chụp được đúng cảnh đó.
    //
    // Và họ tới đây vì bị CHẶN giữa chừng khi đang học, nên phải trả họ về chỗ học,
    // đừng để họ tự tìm đường lần thứ hai.
    return (
      <div className="space-y-2">
        <p className="text-sm font-medium text-state-success-ink">
          ✓ Đã xác nhận. Bạn học tiếp được rồi.
        </p>
        <Link href="/elearning/khoa-cua-toi" className={NUT_PHU}>
          Về khoá của tôi
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <label className="flex cursor-pointer items-start gap-2.5 text-sm text-foreground">
        <input
          type="checkbox"
          checked={daDoc}
          onChange={(e) => setDaDoc(e.target.checked)}
          className="mt-0.5 h-4 w-4 shrink-0 accent-primary"
        />
        <span>Tôi đã đọc và hiểu chính sách theo dõi học tập bản {version}</span>
      </label>
      <button
        type="button"
        disabled={dangGui || !daDoc}
        onClick={() =>
          chuyen(async () => {
            const r = await acceptPolicyAction({});
            if (r.ok) {
              setXong(true);
              // Dựng lại phần máy chủ: đoạn "Bạn chưa xác nhận bản nào" ở trên là
              // RSC, không tự đổi theo state của nút này.
              router.refresh();
              toast.success("Đã xác nhận chính sách theo dõi học tập");
            } else {
              toast.error(r.error.message);
            }
          })
        }
        className={`${NUT_CHINH} h-11 disabled:cursor-not-allowed`}
      >
        {dangGui ? "Đang gửi…" : "Xác nhận và bắt đầu học"}
      </button>
    </div>
  );
}

"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { DoiMatKhauLanDau } from "@/components/portal/onboarding/doi-mat-khau-lan-dau";
import { BuocProvider, ThanhBuoc } from "@/components/public/xac-thuc/buoc-xac-thuc";
import { OMatKhau } from "@/components/public/xac-thuc/o-mat-khau";
import { NutXT, ThongBaoXT } from "@/components/public/v3/ui/xac-thuc";
import { changeOwnPasswordAction } from "./_actions";

/**
 * `bienThe="phu-huynh"` (FA W5): PH đi qua màn onboarding bước 1 (Portal Design System). Sau khi đổi, máy chủ đã tăng `tokenVersion` ⇒ đi `/dang-xuat`
 * (route dọn cookie rồi về `/login`, MANG `callbackUrl` đã lọc `dichCongSauDangNhap` — chỉ trong `/portal`). `dich` do TRANG tính (đã lọc), form không tự dựng URL.
 * `bienThe="nhan-su"`: y hệt trước FA W5.
 */
export function ChangePasswordForm({ bienThe = "nhan-su", dich, v3 = false }: { bienThe?: "nhan-su" | "phu-huynh"; dich?: string; v3?: boolean }) {
  const [pending, startTransition] = useTransition();
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  if (bienThe === "phu-huynh" && v3) return <DoiMatKhauPhuHuynhV3 dich={dich} />;
  if (bienThe === "phu-huynh") {
    return (
      <DoiMatKhauLanDau
        gui={async (a) => {
          const res = await changeOwnPasswordAction(a);
          return res.ok ? { ok: true } : { ok: false, error: res.error ?? "Lỗi đổi mật khẩu" };
        }}
        khiXong={() => diDangXuat(dich)}
      />
    );
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      toast.error("Mật khẩu xác nhận không khớp");
      return;
    }
    startTransition(async () => {
      const res = await changeOwnPasswordAction({ newPassword, confirmPassword });
      if (res.ok) {
        toast.success("Đã đổi mật khẩu — chào mừng bạn!");
        // TẢI LẠI TRANG, không `router.push`. Bản cũ push rồi refresh và người dùng
        // kẹt lại đây, phải tự F5 mới vào được khu làm việc.
        //
        // Vì sao: lúc đăng nhập bằng mật khẩu tạm, client ĐÃ điều hướng tới
        // `/dashboard` một lần và bị layout admin đá về đây (cờ `mustChangePassword`).
        // Router Cache của Next giữ lại kết quả đó cho URL `/dashboard`. Đổi mật khẩu
        // xong, `router.push("/dashboard")` ăn đúng bản đã nhớ ⇒ bật ngược về trang
        // này; `router.refresh()` gọi SAU nên đã muộn. F5 xoá Router Cache nên tay thì
        // được — đúng triệu chứng người dùng báo.
        //
        // Cũng là cách `portal/ho-so` làm sau khi đổi mật khẩu: cờ vừa đổi là thứ mọi
        // layout gác cửa đọc, nên nạp lại nguyên trang vừa chắc vừa đúng nghĩa —
        // sidebar, danh sách vai, quyền đều dựng lại từ đầu.
        window.location.assign("/dashboard");
      } else {
        toast.error(res.error ?? "Lỗi đổi mật khẩu");
      }
    });
  }

  return (
    <form onSubmit={submit} style={{ display: "grid", gap: "14px" }}>
      <div className="fld">
        <label htmlFor="dm-moi">Mật khẩu mới</label>
        <input
          id="dm-moi"
          type="password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          minLength={8}
          maxLength={72}
          required
          autoFocus
          placeholder="Tối thiểu 8 ký tự"
          className="inp"
        />
      </div>
      <div className="fld">
        <label htmlFor="dm-lai">Nhập lại mật khẩu mới</label>
        <input
          id="dm-lai"
          type="password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          minLength={8}
          maxLength={72}
          required
          placeholder="Nhập lại để xác nhận"
          className="inp"
        />
      </div>
      <button
        type="submit"
        disabled={pending}
        className="btn btn-acc"
        style={{ width: "100%", minHeight: "54px" }}
      >
        {pending ? "Đang lưu…" : "Đổi mật khẩu & tiếp tục"}
      </button>
    </form>
  );
}

/** Sau khi đổi: máy chủ đã tăng `tokenVersion` ⇒ đi `/dang-xuat` (dọn cookie, về `/login` mang `callbackUrl` đã lọc). Dùng chung cho hai giao diện PH. */
function diDangXuat(dich?: string) {
  const q = new URLSearchParams({ reason: "password-changed" });
  if (dich) q.set("callbackUrl", dich);
  window.location.assign(`/dang-xuat?${q.toString()}`);
}

/**
 * Tài khoản PH Đợt 1 (Figma 385:102600 «Lần đầu đặt mật khẩu riêng») — chỉ nhánh PH, khi cờ route V3 «dang-nhap» BẬT. CÙNG `changeOwnPasswordAction`,
 * cùng đích. Thanh bước nói đúng luồng thật (bước 2 là «Hồ sơ gia đình»); Figma ghi «Liên kết» (Google, Đợt 2) — không vẽ bước giả.
 */
function DoiMatKhauPhuHuynhV3({ dich }: { dich?: string }) {
  const [pending, startTransition] = useTransition();
  const [moi, datMoi] = useState("");
  const [lai, datLai] = useState("");
  const [loi, datLoi] = useState<string | null>(null);
  const lech = lai.length > 0 && moi !== lai;

  function nop(e: React.FormEvent) {
    e.preventDefault();
    if (moi !== lai) {
      datLoi("Mật khẩu xác nhận không khớp.");
      return;
    }
    datLoi(null);
    startTransition(async () => {
      const r = await changeOwnPasswordAction({ newPassword: moi, confirmPassword: lai });
      if (r.ok) diDangXuat(dich);
      else datLoi(r.error ?? "Lỗi đổi mật khẩu");
    });
  }

  return (
    <BuocProvider>
      <ThanhBuoc bienThe="v3" ten="Các bước bắt đầu dùng tài khoản" nhan={["Đổi mật khẩu", "Hồ sơ gia đình", "Hoàn tất"]} />
      <h1 className="pub-xt-h1 pub-t-d2">Đặt mật khẩu riêng</h1>
      <p className="pub-xt-mo-ta pub-t-body">Ba mẹ đang dùng mật khẩu trung tâm cấp. Đặt mật khẩu mới để chỉ ba mẹ biết.</p>
      <form className="pub-xt-bieu-mau" onSubmit={nop} noValidate data-testid="doi-mat-khau-v3">
        <div className="pub-o">
          <label htmlFor="dm-moi" className="pub-o-nhan pub-t-label">
            Mật khẩu mới
          </label>
          <OMatKhau bienThe="v3" id="dm-moi" value={moi} onChange={datMoi} autoComplete="new-password" placeholder="Ít nhất 8 ký tự" hienDoManh />
        </div>
        <div className="pub-o">
          <label htmlFor="dm-lai" className="pub-o-nhan pub-t-label">
            Nhập lại mật khẩu mới
          </label>
          <OMatKhau bienThe="v3" id="dm-lai" value={lai} onChange={datLai} autoComplete="new-password" placeholder="Gõ lại mật khẩu vừa đặt" invalid={lech} loiId={lech ? "dm-lai-loi" : undefined} />
          {lech && (
            <p role="alert" id="dm-lai-loi" className="pub-o-loi pub-t-caption">
              Hai lần nhập chưa giống nhau.
            </p>
          )}
        </div>
        {loi && !lech ? (
          <ThongBaoXT loai="loi" role="alert">
            {loi}
          </ThongBaoXT>
        ) : null}
        <NutXT type="submit" disabled={pending || moi.length < 8 || moi !== lai}>
          {pending ? "Đang lưu…" : "Lưu và tiếp tục"}
        </NutXT>
        <p className="pub-xt-ghi-chu pub-t-small">Sau khi lưu, ba mẹ đăng nhập lại một lần bằng mật khẩu mới.</p>
      </form>
    </BuocProvider>
  );
}

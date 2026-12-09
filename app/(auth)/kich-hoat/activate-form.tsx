"use client";

import { useState, useEffect, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { OTichChinhSach } from "@/components/public/o-tich-chinh-sach";
import { PubAnh } from "@/components/public/pub-design/pub-anh";
import { OMatKhau } from "@/components/public/xac-thuc/o-mat-khau";
import { OtpSauO } from "@/components/public/xac-thuc/otp-sau-o";
import { useBuoc } from "@/components/public/xac-thuc/buoc-xac-thuc";
import { NutLienKetXT, NutXT, TruongXT } from "@/components/public/v3/ui/xac-thuc";
import { duongKemDich } from "@/lib/auth/route-policy";
import { requestActivationOtp, activateAccount } from "./_actions";
import { requestRegisterOtp, registerParentAccount } from "./dang-ky-actions";

/**
 * HF6 W4 — chữ của chế độ «PH tự đăng ký» (§1). Chế độ kích hoạt giữ NGUYÊN chữ cũ viết thẳng trong JSX bên dưới.
 * `cheDo` vắng (cờ tự đăng ký TẮT) ⇒ biểu mẫu y hệt trước HF6, không có lối sang đăng ký.
 */
const CHU_DANG_KY = {
  h1: "Tạo tài khoản phụ huynh",
  moTa: "Dành cho phụ huynh chưa có tài khoản Sata Robo — kể cả khi con chưa học tại trung tâm. Dùng số điện thoại (hoặc email) của quý phụ huynh.",
  nutGui: "Gửi mã xác minh",
  ghiChu:
    "Vì lý do bảo mật, hệ thống luôn báo đã gửi mã. Nếu số điện thoại/email này đã có tài khoản, vui lòng đăng nhập (hoặc dùng «Quên mật khẩu») — không cần tạo mới. Không nhận được mã sau vài phút, xin liên hệ trung tâm.",
  nutXong: "Tạo tài khoản & đặt mật khẩu",
  dangXong: "Đang tạo tài khoản…",
  toastXong: "Đã tạo tài khoản! Mời quý phụ huynh đăng nhập.",
} as const;

// Markup CHÉP từ artifact "Activate" (h1 + `.otp` + `.linkbtn` + `.btn-acc` + `.success`); thanh bước 1·2·3 do trang dựng (BuocProvider).
// GIỮ NGUYÊN luồng thật: bước 1 nhập SĐT/email + ô tích chính sách (BCT) → gửi mã; bước 2 mã OTP + mật khẩu (2 ô) → kích hoạt; bước 3 xong.
//
// KHÔNG vẽ "Nhận mã qua: Zalo / SMS / Email" (`.pill-tabs`): hệ thống tự chọn kênh (Zalo, hoặc email) — không có lựa chọn nào của người dùng
// để ghi. Artifact chỉ có bước nhập mã; bước 1 (nhập SĐT/email) và bước đặt mật khẩu dùng lại đúng các lớp `.fld`/`.inp`/`.pw`/`.meter`.
const ICON_NGUOI = (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
    <circle cx="9" cy="7" r="4"></circle>
    <path d="M23 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"></path>
  </svg>
);
const ICON_KHIEN = (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
  </svg>
);

export function ActivateForm({
  bienThe,
  callbackUrl,
  cheDo,
}: {
  bienThe?: "v3";
  /** HF6 §3 — đích sau khi đăng nhập (đã qua `sanitizeCallbackUrl` ở trang). Vắng ⇒ `/login` trần như cũ. */
  callbackUrl?: string;
  /** HF6 §1 — chỉ có khi cờ tự đăng ký BẬT. */
  cheDo?: "kich-hoat" | "dang-ky";
}) {
  const router = useRouter();
  const dangKy = cheDo === "dang-ky";
  const loginHref = duongKemDich("/login", callbackUrl);
  // Lối qua lại giữa hai chế độ (chỉ khi cờ bật), luôn mang theo đích.
  const sangDangKyHref = cheDo === "kich-hoat" ? duongKemDich("/kich-hoat", callbackUrl, { "dang-ky": "1" }) : null;
  const sangKichHoatHref = dangKy ? duongKemDich("/kich-hoat", callbackUrl) : null;
  const { datBuoc } = useBuoc();
  const [pending, startTransition] = useTransition();
  const [step, setStep] = useState<"identify" | "verify" | "done">("identify");
  const [identifier, setIdentifier] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  // ĐẶT MẬT KHẨU 2 BƯỚC (04/09, chủ dự án): gõ sai một ký tự là kích hoạt xong với mật khẩu mình không biết, mà mã OTP thì đã tiêu.
  const [password2, setPassword2] = useState("");
  const [cooldown, setCooldown] = useState(0);
  // Hồ sơ BCT mục 3 — mặc định CHƯA tích (ảnh minh hoạ vẽ ô vuông rỗng).
  const [dongYCsbm, setDongYCsbm] = useState(false);

  useEffect(() => {
    datBuoc(step === "identify" ? 1 : step === "verify" ? 2 : 3);
  }, [step, datBuoc]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  function sendOtp() {
    startTransition(async () => {
      const res = dangKy ? await requestRegisterOtp(identifier) : await requestActivationOtp(identifier);
      if (res.ok) {
        toast.success(dangKy ? "Đã gửi mã xác minh qua Zalo hoặc email (nếu hợp lệ)." : "Đã gửi mã kích hoạt qua Zalo hoặc email (nếu hợp lệ).");
        setStep("verify");
        setCooldown(res.cooldownSec ?? 60);
      } else {
        toast.error(res.error ?? "Lỗi gửi mã");
        if (res.cooldownSec) setCooldown(res.cooldownSec);
      }
    });
  }

  function resend() {
    if (cooldown > 0) return;
    sendOtp();
  }

  function activate() {
    startTransition(async () => {
      const res = dangKy
        ? await registerParentAccount({ identifier, code, password })
        : await activateAccount({ identifier, code, password });
      if (res.ok) {
        toast.success(dangKy ? CHU_DANG_KY.toastXong : "Kích hoạt thành công! Bạn có thể đăng nhập.");
        setStep("done");
      } else toast.error(res.error ?? "Lỗi kích hoạt");
    });
  }

  /** Quay về bước nhập SĐT (gõ sai số): xoá mã + mật khẩu đã gõ để không gửi nhầm cho số khác. */
  function doiSo() {
    setStep("identify");
    setCode("");
    setPassword("");
    setPassword2("");
    setCooldown(0);
  }

  // Hai ô khớp nhau chưa — tính Ở ĐÂY (không rải trong JSX) để nút bấm và dòng báo lỗi không thể nói ngược nhau.
  const duMinh = password.length >= 8;
  const khopNhau = password2.length > 0 && password === password2;
  const lechMk = password2.length > 0 && password !== password2;

  // PS-v3: CHỈ đổi giao diện (cờ route «kich-hoat»). `sendOtp`/`activate`/`resend` và mọi điều kiện khoá nút dùng chung với V2 ở trên.
  if (bienThe === "v3") {
    if (step === "done") {
      return (
        <div className="pub-xt-xong">
          <h1 className="pub-xt-h1 pub-t-d2">Tài khoản đã sẵn sàng!</h1>
          <p className="pub-xt-mo-ta pub-t-body">Tài khoản đã được kích hoạt. Đăng nhập bằng số điện thoại (hoặc email) và mật khẩu vừa đặt.</p>
          <NutXT type="button" onClick={() => router.push(loginHref)}>
            Đến trang đăng nhập
          </NutXT>
        </div>
      );
    }
    return (
      <>
        <h1 className="pub-xt-h1 pub-t-d2">{dangKy ? CHU_DANG_KY.h1 : "Kích hoạt tài khoản"}</h1>
        {step === "identify" ? (
          <>
            <p className="pub-xt-mo-ta pub-t-body">{dangKy ? CHU_DANG_KY.moTa : "Dành cho phụ huynh mới nhận tài khoản từ trung tâm."}</p>
            {/* HF6 W4 — PH chưa có tài khoản (đến từ «Khám phá bộ quà tặng») thấy lối tạo tài khoản NGAY, trước khi gõ số vào form kích hoạt. */}
            {sangDangKyHref && (
              <p className="pub-xt-mo-ta pub-t-body" data-testid="kh-sang-dang-ky">
                Chưa có tài khoản Sata Robo?{" "}
                <Link href={sangDangKyHref} title="Tạo tài khoản phụ huynh">
                  Tạo tài khoản phụ huynh
                </Link>
              </p>
            )}
          </>
        ) : (
          <p className="pub-xt-mo-ta pub-t-body">
            Nhập mã 6 số Sata Robo vừa gửi tới <b>{identifier}</b> qua Zalo hoặc email.
          </p>
        )}
        <div className="pub-xt-bieu-mau">
          <TruongXT
            id="kh-id"
            nhan="Số điện thoại hoặc Email"
            type="text"
            inputMode="email"
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            disabled={step === "verify" || pending}
            placeholder="0905123456"
          />
          {step === "identify" && (
            <>
              <OTichChinhSach checked={dongYCsbm} onChange={(e) => setDongYCsbm(e.target.checked)} disabled={pending} wrapperClassName="pub-xt-dong-y" />
              <NutXT type="button" onClick={sendOtp} disabled={pending || !identifier || !dongYCsbm}>
                {pending ? "Đang gửi…" : dangKy ? CHU_DANG_KY.nutGui : "Gửi mã kích hoạt"}
              </NutXT>
              {dangKy ? (
                <p className="pub-xt-ghi-chu pub-t-small">{CHU_DANG_KY.ghiChu}</p>
              ) : (
                <p className="pub-xt-ghi-chu pub-t-small">
                  Vì lý do bảo mật, hệ thống luôn báo đã gửi mã. Nếu tài khoản của quý phụ huynh <b>đã kích hoạt trước đó</b>, vui lòng đăng nhập bằng mật khẩu đã đặt. Không nhận được mã sau vài phút, xin liên hệ trung tâm.
                </p>
              )}
            </>
          )}
          {step === "verify" && (
            <>
              <OtpSauO bienThe="v3" value={code} onChange={setCode} nhan="Mã OTP (6 số gửi qua Zalo hoặc email)" />
              <p className="pub-xt-hang-phu pub-t-small">
                <span>Chưa nhận được mã?</span>
                {cooldown > 0 ? (
                  <span>
                    Gửi lại sau <b>{cooldown}s</b>
                  </span>
                ) : (
                  <NutLienKetXT onClick={resend} disabled={pending}>
                    Gửi lại mã
                  </NutLienKetXT>
                )}
              </p>
              <div className="pub-o">
                <label htmlFor="kh-mk1" className="pub-o-nhan pub-t-label">
                  Đặt mật khẩu (≥ 8 ký tự)
                </label>
                <OMatKhau bienThe="v3" id="kh-mk1" value={password} onChange={setPassword} autoComplete="new-password" hienDoManh />
              </div>
              <div className="pub-o">
                <label htmlFor="kh-mk2" className="pub-o-nhan pub-t-label">
                  Nhập lại mật khẩu
                </label>
                <OMatKhau bienThe="v3" id="kh-mk2" value={password2} onChange={setPassword2} autoComplete="new-password" invalid={lechMk} loiId={lechMk ? "kh-mk2-loi" : undefined} />
                {lechMk && (
                  <p role="alert" id="kh-mk2-loi" className="pub-o-loi pub-t-caption">
                    Hai lần nhập chưa giống nhau.
                  </p>
                )}
              </div>
              <NutXT type="button" onClick={activate} disabled={pending || code.length !== 6 || !duMinh || !khopNhau}>
                {pending ? (dangKy ? CHU_DANG_KY.dangXong : "Đang kích hoạt…") : dangKy ? CHU_DANG_KY.nutXong : "Kích hoạt & đặt mật khẩu"}
              </NutXT>
              <p className="pub-xt-ghi-chu pub-t-small">
                Nhập sai số điện thoại?{" "}
                <NutLienKetXT onClick={doiSo}>Đổi số</NutLienKetXT>
              </p>
            </>
          )}
        </div>
        <p className="pub-xt-chan pub-t-body">
          Đã có mật khẩu?{" "}
          <Link href={loginHref} title="Đăng nhập">
            Đăng nhập
          </Link>
        </p>
        {sangKichHoatHref && (
          <p className="pub-xt-chan pub-t-body" data-testid="kh-sang-kich-hoat">
            Trung tâm đã cấp tài khoản cho quý phụ huynh?{" "}
            <Link href={sangKichHoatHref} title="Kích hoạt tài khoản">
              Kích hoạt tài khoản
            </Link>
          </p>
        )}
      </>
    );
  }

  if (step === "done") {
    return (
      <div className="success">
        <div className="burst">
          <PubAnh id="da847c40d631e0b7a535a73c3172ac50" alt="" sizes="170px" />
        </div>
        <h1>
          Tài khoản <span className="grad">đã sẵn sàng!</span>
        </h1>
        <p style={{ margin: "0", color: "var(--muted)" }}>Tài khoản đã được kích hoạt. Đăng nhập bằng số điện thoại (hoặc email) và mật khẩu vừa đặt.</p>
        <button type="button" className="btn btn-acc" onClick={() => router.push(loginHref)} style={{ width: "100%", minHeight: "52px" }}>
          Đến trang đăng nhập
        </button>
      </div>
    );
  }

  return (
    <>
      {dangKy ? (
        <h1>
          Tạo <span className="grad">tài khoản phụ huynh</span>
        </h1>
      ) : (
        <h1>
          Kích hoạt <span className="grad">tài khoản</span>
        </h1>
      )}
      {step === "identify" ? (
        <>
          <p style={{ margin: "6px 0 18px", color: "var(--muted)" }}>{dangKy ? CHU_DANG_KY.moTa : "Dành cho phụ huynh mới nhận tài khoản từ trung tâm."}</p>
          {sangDangKyHref && (
            <p style={{ margin: "-10px 0 18px", color: "var(--muted)" }} data-testid="kh-sang-dang-ky">
              Chưa có tài khoản Sata Robo?{" "}
              <Link href={sangDangKyHref} style={{ fontWeight: "700" }} title="Tạo tài khoản phụ huynh">
                Tạo tài khoản phụ huynh
              </Link>
            </p>
          )}
        </>
      ) : (
        <p style={{ margin: "6px 0 14px", color: "var(--muted)" }}>
          Nhập mã 6 số Sata Robo vừa gửi tới <b style={{ color: "var(--text)" }}>{identifier}</b> qua Zalo hoặc email.
        </p>
      )}

      <div style={{ display: "grid", gap: "14px" }}>
        <div className="fld">
          <label htmlFor="kh-id">
            {ICON_NGUOI} Số điện thoại hoặc Email
          </label>
          {/* AUTH-SĐT P5 — cùng lựa chọn với ô định danh ở /login (P3): inputMode="email" chứ KHÔNG phải "tel" (bàn phím tel
              không có chữ cái nên phụ huynh dùng email sẽ không gõ nổi). */}
          <input
            id="kh-id"
            className="inp"
            type="text"
            inputMode="email"
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            disabled={step === "verify" || pending}
            placeholder="0905123456"
          />
        </div>

        {step === "identify" && (
          <>
            {/* Hồ sơ BCT mục 3 — ảnh minh hoạ chụp ĐÚNG màn này. Đặt ở BƯỚC 1 vì dữ liệu cá nhân của phụ huynh bắt đầu rời trình duyệt
                ngay khi bấm "Gửi mã kích hoạt". */}
            <OTichChinhSach checked={dongYCsbm} onChange={(e) => setDongYCsbm(e.target.checked)} disabled={pending} wrapperClassName="" />
            <button
              type="button"
              onClick={sendOtp}
              disabled={pending || !identifier || !dongYCsbm}
              className="btn btn-acc"
              style={{ width: "100%", minHeight: "54px", fontSize: "16px" }}
            >
              {pending ? "Đang gửi…" : dangKy ? CHU_DANG_KY.nutGui : "Gửi mã kích hoạt"}
            </button>
            {/* AUTH-SĐT P0 §3.4 — bù cho việc bịt oracle liệt kê tài khoản: hệ thống luôn trả cùng một câu nên không còn nói được
                "tài khoản đã kích hoạt". Dòng tĩnh này thay thế thông điệp đó (chốt 29/07). */}
            {dangKy ? (
              <p style={{ margin: 0, fontSize: "14px", color: "var(--muted)" }}>{CHU_DANG_KY.ghiChu}</p>
            ) : (
              <p style={{ margin: 0, fontSize: "14px", color: "var(--muted)" }}>
                Vì lý do bảo mật, hệ thống luôn báo đã gửi mã. Nếu tài khoản của quý phụ huynh <b style={{ color: "var(--text)" }}>đã kích hoạt trước đó</b>, vui lòng đăng nhập
                bằng mật khẩu đã đặt. Không nhận được mã sau vài phút, xin liên hệ trung tâm.
              </p>
            )}
          </>
        )}

        {step === "verify" && (
          <>
            <OtpSauO value={code} onChange={setCode} nhan="Mã OTP (6 số gửi qua Zalo hoặc email)" />
            <p style={{ margin: "0", fontSize: "14px", color: "var(--muted)", display: "flex", justifyContent: "space-between", gap: "10px", flexWrap: "wrap" }}>
              <span>Chưa nhận được mã?</span>
              {cooldown > 0 ? (
                <span>
                  Gửi lại sau{" "}
                  <b className="mono" style={{ color: "var(--accT)" }}>
                    {cooldown}s
                  </b>
                </span>
              ) : (
                <button type="button" className="linkbtn" onClick={resend} disabled={pending}>
                  Gửi lại mã
                </button>
              )}
            </p>
            <div className="fld">
              <label htmlFor="kh-mk1">
                {ICON_KHIEN} Đặt mật khẩu (≥ 8 ký tự)
              </label>
              <OMatKhau id="kh-mk1" value={password} onChange={setPassword} autoComplete="new-password" hienDoManh />
            </div>
            <div className="fld">
              <label htmlFor="kh-mk2">
                {ICON_KHIEN} Nhập lại mật khẩu
              </label>
              <OMatKhau id="kh-mk2" value={password2} onChange={setPassword2} autoComplete="new-password" invalid={lechMk} />
              {lechMk && (
                <span role="alert" style={{ fontSize: "13px", fontWeight: 700, color: "#ef4444" }}>
                  Hai lần nhập chưa giống nhau.
                </span>
              )}
            </div>
            <button
              type="button"
              className="btn btn-acc"
              onClick={activate}
              disabled={pending || code.length !== 6 || !duMinh || !khopNhau}
              style={{ width: "100%", minHeight: "54px", fontSize: "16px" }}
            >
              {pending ? (dangKy ? CHU_DANG_KY.dangXong : "Đang kích hoạt…") : dangKy ? CHU_DANG_KY.nutXong : "Kích hoạt & đặt mật khẩu"}
            </button>
            <p style={{ margin: "0", textAlign: "center", fontSize: "14px", color: "var(--muted)" }}>
              Nhập sai số điện thoại?{" "}
              <button type="button" className="linkbtn" onClick={doiSo}>
                Đổi số
              </button>
            </p>
          </>
        )}
      </div>
      <p style={{ margin: "18px 0 0", textAlign: "center", color: "var(--muted)" }}>
        Đã có mật khẩu?{" "}
        <Link href={loginHref} style={{ fontWeight: "700" }} title="Đăng nhập">
          Đăng nhập
        </Link>
      </p>
      {sangKichHoatHref && (
        <p style={{ margin: "8px 0 0", textAlign: "center", color: "var(--muted)" }} data-testid="kh-sang-kich-hoat">
          Trung tâm đã cấp tài khoản cho quý phụ huynh?{" "}
          <Link href={sangKichHoatHref} style={{ fontWeight: "700" }} title="Kích hoạt tài khoản">
            Kích hoạt tài khoản
          </Link>
        </p>
      )}
    </>
  );
}

"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getSession, signIn } from "next-auth/react";
import { toast } from "sonner";
import { AlertTriangle, Ban } from "lucide-react";
import { loginSchema } from "@/lib/validators/auth";
import { LOI_MANG, LOI_PHIEN, loiTuKetQuaSignIn } from "@/lib/auth/loi-dang-nhap";
import { THUOC_TINH_SAN_SANG } from "./script-chan-doan";
import { TRUONG_CO_CHON, TRUONG_GHI_NHO } from "@/lib/auth/phien-tam-truong";
import { duongKemDich } from "@/lib/auth/route-policy";
import { OMatKhau } from "@/components/public/xac-thuc/o-mat-khau";
import { NutXT, ThongBaoXT, TruongXT } from "@/components/public/v3/ui/xac-thuc";

// Biểu mẫu đăng nhập — markup CHÉP từ artifact "Login" (`<form>` + `.fld` + `.pw` + nút `.btn-acc`; tiêu đề/thẻ do `page.tsx` dựng).
// GIỮ NGUYÊN luồng Auth.js signIn + callbackUrl + cảnh báo phiên + link kích hoạt tài khoản (phụ huynh mới).
//
// KHÔNG vẽ những thứ artifact có mà luồng thật không có: Passkey (không có nhà cung cấp nào; nút Google của V3 do `page.tsx` dựng, sau cờ), "Đăng ký phụ huynh" (không có tự đăng ký — tài khoản phụ huynh do trung tâm cấp rồi
// KÍCH HOẠT ở /kich-hoat, nên dòng cuối nói "Phụ huynh mới? Kích hoạt tài khoản").
//
// HAI đường gửi: JavaScript chạy được ⇒ `submit` (preventDefault, `signIn` như cũ). Không chạy được ⇒ trình duyệt gửi POST thuần
// tới `/api/dang-nhap` (route handler cố định, KHÔNG phải Server Action — id của action đổi theo mỗi bản build nên tab cũ gửi bị 409). Hai ô KHÔNG do React giữ giá trị: đọc thẳng từ biểu mẫu, nên chữ phụ huynh gõ trước khi trang tải xong không bị mất.
type Props = {
  /** Đã làm sạch ở server (`dichSauDangNhap`). */
  callbackUrl: string;
  reason: string | null;
  /** Chữ lỗi từ đường gửi không-JavaScript (`?loi=`); rỗng = không lỗi. */
  loiBanDau: string;
  /** PS-v3 (cờ route «dang-nhap»): chỉ đổi giao diện; cùng `submit`, cùng đường gửi POST thuần. */
  bienThe?: "v3";
  /** Giá trị `callbackUrl` GỐC trên URL (chưa làm sạch) — chỉ để dựng link «Kích hoạt tài khoản» khi cờ PH tự đăng ký BẬT. */
  callbackGoc?: string | null;
  /** HF6 W4 (THAP-5): cờ PH tự đăng ký BẬT (trang server truyền xuống). TẮT (PROD) ⇒ link trần như cũ. */
  mangDichSangKichHoat?: boolean;
};

export function LoginForm({ callbackUrl, reason, loiBanDau, bienThe, callbackGoc = null, mangDichSangKichHoat = false }: Props) {
  const router = useRouter();
  // HF6 W4 §3 — PH mới bấm «Kích hoạt tài khoản» từ trang đăng nhập có đích (vd hộp quà) ⇒ /kich-hoat mang theo đích đã kiểm; không có đích ⇒ link trần.
  const kichHoatHref = mangDichSangKichHoat ? duongKemDich("/kich-hoat", callbackGoc) : "/kich-hoat";
  // Tài khoản PH Đợt 1 (Figma 366:101877) — «Đăng ký phụ huynh» CHỈ khi cờ PH tự đăng ký BẬT (cùng cờ quyết `mangDichSangKichHoat`); TẮT ⇒ không vẽ nút giả.
  const dangKyHref = mangDichSangKichHoat ? duongKemDich("/kich-hoat", callbackGoc, { "dang-ky": "1" }) : null;

  const [daKhoiDong, setDaKhoiDong] = useState(false);
  const [show, setShow] = useState(false);
  const [error, setError] = useState(loiBanDau);
  const [loading, setLoading] = useState(false);
  /** Chỉ nhánh V3: ô mật khẩu V3 cần `value` (đo độ mạnh); đường gửi vẫn đọc từ biểu mẫu. */
  const [matKhauV3, setMatKhauV3] = useState("");
  /** Lỗi kiểm dữ liệu THEO TỪNG Ô (chỉ nhánh V3 gắn aria đúng ô). */
  const [loiTruong, setLoiTruong] = useState<{ identifier?: string; password?: string }>({});

  useEffect(() => {
    document.documentElement.setAttribute(THUOC_TINH_SAN_SANG, "1");
    setDaKhoiDong(true);
  }, []);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const o = new FormData(e.currentTarget);
    const parsed = loginSchema.safeParse({ identifier: o.get("identifier"), password: o.get("password") });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Thông tin đăng nhập chưa hợp lệ.");
      const theoO: { identifier?: string; password?: string } = {};
      for (const i of parsed.error.issues) {
        const k = i.path[0];
        if ((k === "identifier" || k === "password") && !theoO[k]) theoO[k] = i.message;
      }
      setLoiTruong(theoO);
      return;
    }
    setError("");
    setLoiTruong({});
    setLoading(true);
    let loi: string | null;
    try {
      const result = await signIn("credentials", {
        identifier: parsed.data.identifier,
        password: parsed.data.password,
        // «Ghi nhớ đăng nhập» — chỉ biểu mẫu V3 có ô (V2 không gửi cờ ⇒ ghi nhớ như cũ).
        ...(o.get(TRUONG_CO_CHON) === "1" ? { [TRUONG_CO_CHON]: "1", [TRUONG_GHI_NHO]: o.get(TRUONG_GHI_NHO) === "1" ? "1" : "" } : {}),
        redirect: false,
      });
      loi = loiTuKetQuaSignIn(result);
      // signIn báo OK nhưng trình duyệt có THẬT SỰ giữ cookie phiên không? Trình duyệt nhúng
      // của Zalo/Facebook hay nuốt cookie: không kiểm thì router.push bị proxy đá ngược về
      // /login, form hiện lại y nguyên — người dùng bấm lại, và lần thứ 6 chạm giới hạn
      // 5 lượt/phút mới thấy "sai mật khẩu" (đo từ báo cáo 23/10).
      if (!loi && !(await getSession())?.user) loi = LOI_PHIEN;
    } catch {
      loi = LOI_MANG;
    }
    setLoading(false);
    if (loi) {
      toast.error(loi);
      setError(loi);
      return;
    }
    router.push(callbackUrl);
    router.refresh();
  }

  // PS-v3: CHỈ đổi giao diện. `submit`, state và đường gửi POST thuần (`method`/`action`/`name`) dùng chung — không có bản sao logic.
  if (bienThe === "v3") {
    return (
      <>
        {reason === "session-invalidated" && (
          <ThongBaoXT loai="luu-y" role="alert">
            <b>Phiên đăng nhập đã hết hạn.</b> Tài khoản vừa được cập nhật (vai trò, mật khẩu hoặc quyền). Vui lòng đăng nhập lại.
          </ThongBaoXT>
        )}
        {reason === "session-disabled" && (
          <ThongBaoXT loai="loi" role="alert">
            <b>Tài khoản đã bị vô hiệu hoá.</b> Liên hệ admin nếu cần hỗ trợ.
          </ThongBaoXT>
        )}
        {reason === "google-da-noi" && (
          <ThongBaoXT loai="thanh-cong" role="status">
            <b>Đã nối Google với tài khoản có sẵn của ba mẹ.</b> Bấm đăng nhập bằng Google một lần nữa để vào.
          </ThongBaoXT>
        )}
        <form className="pub-xt-bieu-mau" method="post" action="/api/dang-nhap" onSubmit={submit} aria-labelledby="login-title" noValidate>
          <input type="hidden" name="callbackUrl" value={callbackUrl} />
          <TruongXT
            id="identifier"
            name="identifier"
            nhan="Số điện thoại hoặc email"
            type="text"
            inputMode="email"
            required
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            placeholder="VD: 09xx xxx xxx"
            loi={loiTruong.identifier}
          />
          <div className="pub-o">
            <div className="pub-xt-nhan-hang">
              <label htmlFor="password" className="pub-o-nhan pub-t-label">
                Mật khẩu
              </label>
              <Link href="/quen-mat-khau" className="pub-xt-lk pub-t-small-sb" title="Quên mật khẩu">
                Quên mật khẩu?
              </Link>
            </div>
            <OMatKhau bienThe="v3" id="password" name="password" value={matKhauV3} onChange={setMatKhauV3} autoComplete="current-password" loiId={loiTruong.password ? "password-loi" : undefined} />
            {loiTruong.password && (
              <p id="password-loi" role="alert" className="pub-o-loi pub-t-caption">
                {loiTruong.password}
              </p>
            )}
          </div>
          {/* «Ghi nhớ đăng nhập» (Owner 24/12 «Làm thật»): bỏ tích ⇒ phiên hết khi đóng trình duyệt; tích ⇒ 30 ngày như cũ. Mặc định TÍCH = giữ hành vi cũ
              (trang dùng chung với nhân sự) — đổi mặc định là quyết định Owner. Ô ẩn `coChonGhiNho` cho server biết biểu mẫu CÓ ô (ô bỏ tích không được gửi). */}
          <input type="hidden" name={TRUONG_CO_CHON} value="1" />
          <label className="pub-xt-ghi-nho pub-t-small">
            <input type="checkbox" name={TRUONG_GHI_NHO} value="1" defaultChecked />
            <span>Ghi nhớ đăng nhập trên thiết bị này</span>
          </label>
          {error && !loiTruong.identifier && !loiTruong.password && (
            <ThongBaoXT loai="loi" role="alert" id="login-loi">
              <b>Chưa đăng nhập được</b>
              <p>{error}</p>
            </ThongBaoXT>
          )}
          <NutXT type="submit" disabled={loading}>
            Đăng nhập
          </NutXT>
        </form>
        {dangKyHref && (
          <p className="pub-xt-chan pub-t-body" data-testid="dn-sang-dang-ky">
            Chưa có tài khoản?{" "}
            <Link href={dangKyHref} title="Đăng ký phụ huynh">
              Đăng ký phụ huynh
            </Link>
          </p>
        )}
        <p className="pub-xt-chan pub-t-body">
          Trung tâm đã tạo tài khoản?{" "}
          <Link href={kichHoatHref} title="Kích hoạt tài khoản">
            Kích hoạt tài khoản
          </Link>
        </p>
      </>
    );
  }

  return (
    <>
      {reason === "session-invalidated" && (
        <div role="alert" style={{ display: "flex", gap: 8, alignItems: "flex-start", margin: "0 0 14px", padding: "12px 14px", borderRadius: 12, border: "1px solid rgba(245,158,11,.55)", background: "rgba(245,158,11,.12)", fontSize: 14 }}>
          <AlertTriangle size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2, color: "#d97706" }} />
          <div>
            <b>Phiên đăng nhập đã hết hạn.</b> Tài khoản vừa được cập nhật (vai trò, mật khẩu hoặc quyền). Vui lòng đăng nhập lại.
          </div>
        </div>
      )}
      {reason === "session-disabled" && (
        <div role="alert" style={{ display: "flex", gap: 8, alignItems: "flex-start", margin: "0 0 14px", padding: "12px 14px", borderRadius: 12, border: "1px solid rgba(239,68,68,.45)", background: "rgba(239,68,68,.1)", fontSize: 14 }}>
          <Ban size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2, color: "#ef4444" }} />
          <div>
            <b>Tài khoản đã bị vô hiệu hoá.</b> Liên hệ admin nếu cần hỗ trợ.
          </div>
        </div>
      )}

      <form method="post" action="/api/dang-nhap" style={{ display: "grid", gap: "14px" }} onSubmit={submit} aria-labelledby="login-title" noValidate>
        <input type="hidden" name="callbackUrl" value={callbackUrl} />
        <div className="fld">
          <label htmlFor="identifier">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
              <circle cx="9" cy="7" r="4"></circle>
              <path d="M23 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"></path>
            </svg>{" "}
            Số điện thoại hoặc email
          </label>
          {/* inputMode="email" (không phải "tel" dù ưu tiên SĐT): bàn phím tel trên mobile KHÔNG có chữ cái → nhân sự/GV không gõ nổi email. */}
          <input
            id="identifier"
            name="identifier"
            className="inp"
            type="text"
            inputMode="email"
            required
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            placeholder="VD: 09xx xxx xxx"
          />
        </div>
        <div className="fld">
          <label htmlFor="password" style={{ justifyContent: "space-between" }}>
            <span style={{ display: "flex", gap: "7px", alignItems: "center" }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
              </svg>{" "}
              Mật khẩu
            </span>
            {/* AUTH-SĐT P6 — lối vào duy nhất của /quen-mat-khau. */}
            <Link href="/quen-mat-khau" style={{ fontSize: "13px" }} title="Quên mật khẩu">
              Quên mật khẩu?
            </Link>
          </label>
          <div className="pw">
            <input
              id="password"
              name="password"
              className="inp"
              type={show ? "text" : "password"}
              required
              autoComplete="current-password"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              placeholder="••••••••"
            />
            {/* Không có JavaScript thì nút này bấm không làm gì ⇒ không vẽ (luật affordance). */}
            {daKhoiDong && (
              <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? "Ẩn ký tự" : "Hiện ký tự"} aria-pressed={show}>
                {show ? (
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                    <path d="M17.9 17.9A10.1 10.1 0 0 1 12 20c-7 0-11-8-11-8a18.5 18.5 0 0 1 5.1-5.9M9.9 4.2A9.1 9.1 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.2 3.2M1 1l22 22"></path>
                    <path d="M14.1 14.1a3 3 0 1 1-4.2-4.2"></path>
                  </svg>
                ) : (
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8S1 12 1 12z"></path>
                    <circle cx="12" cy="12" r="3"></circle>
                  </svg>
                )}
              </button>
            )}
          </div>
        </div>

        {error && (
          <p role="alert" style={{ margin: 0, fontSize: "13px", fontWeight: 700, color: "#ef4444" }}>
            {error}
          </p>
        )}

        <button type="submit" className="btn btn-acc" disabled={loading} style={{ width: "100%", minHeight: "54px", fontSize: "16px" }}>
          Đăng nhập{" "}
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M7 17L17 7M8 7h9v9"></path>
          </svg>
        </button>
      </form>
      <p style={{ margin: "18px 0 0", textAlign: "center", color: "var(--muted)" }}>
        Phụ huynh mới?{" "}
        <Link href={kichHoatHref} style={{ fontWeight: "700" }} title="Kích hoạt tài khoản">
          Kích hoạt tài khoản
        </Link>
      </p>
    </>
  );
}

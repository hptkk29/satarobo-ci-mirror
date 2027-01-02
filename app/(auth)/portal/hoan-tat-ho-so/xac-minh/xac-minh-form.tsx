"use client";

import { useEffect, useState, useTransition } from "react";
import { HopMaXT, NutLienKetXT, NutXT, ThongBaoXT, TruongXT } from "@/components/public/v3/ui/xac-thuc";
import { guiMaGoogleAction, xacNhanGoogleAction } from "./_actions";

/** Màn KHÔNG nói số này đã có tài khoản hay chưa trước khi mã đúng. Mã chỉ gửi khi ba mẹ bấm (mỗi mã Zalo tốn phí). */
export function XacMinhGoogleForm({ soBanDau, dich = "/portal" }: { soBanDau: string; /** Trang cổng mở sau khi xong hoặc «Để sau»; máy chủ đã lọc. */ dich?: string }) {
  const [so, setSo] = useState(soBanDau);
  const [ma, setMa] = useState("");
  const [buoc, setBuoc] = useState<"so" | "ma">("so");
  const [loi, setLoi] = useState("");
  const [cho, setCho] = useState(0);
  const [ban, chay] = useTransition();

  useEffect(() => {
    if (cho <= 0) return;
    const t = setTimeout(() => setCho(cho - 1), 1000);
    return () => clearTimeout(t);
  }, [cho]);

  const gui = () =>
    chay(async () => {
      setLoi("");
      const r = await guiMaGoogleAction(so);
      if (!r.ok) return setLoi(r.error);
      setBuoc("ma");
      setMa("");
      setCho(r.cooldownSec);
    });
  const xacNhan = () =>
    chay(async () => {
      setLoi("");
      const r = await xacNhanGoogleAction({ soDienThoai: so, ma });
      if (!r.ok) return setLoi(r.error);
      // Đã gộp mà chưa đổi được phiên ⇒ phiên này thuộc tài khoản vừa khoá: đăng xuất rồi vào lại bằng Google. Tải lại hẳn trang để mọi thứ đọc phiên mới.
      window.location.assign(r.phaiDangNhapLai ? "/dang-xuat?reason=google-da-noi" : dich);
    });

  return (
    <>
      <h1 className="pub-xt-h1 pub-t-d2">Xác minh số điện thoại</h1>
      <p className="pub-xt-mo-ta pub-t-body">Con đang học tại Sata Robo? Xác minh số đã đăng ký với trung tâm để thấy lịch học và học phí của con ngay trong tài khoản này.</p>
      <form
        className="pub-xt-bieu-mau"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (buoc === "so") gui();
          else xacNhan();
        }}
      >
        <TruongXT id="xm-sdt" nhan="Số điện thoại dùng Zalo" type="tel" inputMode="tel" autoComplete="tel" value={so} onChange={(e) => setSo(e.target.value)} disabled={buoc === "ma" || ban} />
        {buoc === "ma" && (
          <>
            <HopMaXT dangDemNguoc={cho > 0} ghiChu="Mã gửi qua Zalo tới số ở trên, có thể đến chậm vài phút." />
            <TruongXT id="xm-ma" nhan="Mã xác minh (6 số)" dang="ma" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={ma} onChange={(e) => setMa(e.target.value.replace(/\D/g, ""))} />
          </>
        )}
        {loi && (
          <ThongBaoXT loai="loi" role="alert">
            <p>{loi}</p>
          </ThongBaoXT>
        )}
        <NutXT type="submit" disabled={ban || (buoc === "so" ? !so.trim() : ma.length !== 6)}>
          {buoc === "so" ? (ban ? "Đang gửi…" : "Gửi mã qua Zalo") : ban ? "Đang xác minh…" : "Xác minh"}
        </NutXT>
      </form>
      {buoc === "ma" && (
        <p className="pub-xt-chan pub-t-body">
          {cho > 0 ? `Gửi lại mã sau ${cho}s` : <NutLienKetXT onClick={gui} disabled={ban}>Gửi lại mã</NutLienKetXT>} ·{" "}
          <NutLienKetXT onClick={() => { setBuoc("so"); setLoi(""); }} disabled={ban}>Đổi số</NutLienKetXT>
        </p>
      )}
      <p className="pub-xt-chan pub-t-body">
        <a href={dich}>{dich === "/portal" ? "Để sau, vào trang phụ huynh" : "Để sau, tiếp tục"}</a>
      </p>
    </>
  );
}

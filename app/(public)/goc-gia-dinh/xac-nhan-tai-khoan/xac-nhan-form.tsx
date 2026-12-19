"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { DUONG_DANG_NHAP, DUONG_QUEN_MAT_KHAU, DUONG_TAO_TAI_KHOAN_GIA_DINH } from "@/lib/parents/cap-tai-khoan-thong-bao";
import { xacNhanTaiKhoanGiaDinhAction, xemYeuCauXacNhanAction } from "./_actions/actions";

/**
 * Token nằm ở FRAGMENT (`#t=…`): không đi vào nhật ký máy chủ/CDN, không vào Referer. Trang chỉ ĐỌC nó ở client, xoá khỏi thanh địa chỉ ngay,
 * và chỉ bấm nút (POST) mới tiêu — trình quét thư/bot tự mở liên kết bằng GET nên không thể xác nhận hộ.
 */
export function XacNhanForm() {
  const [token, setToken] = useState<string | null>(null);
  const [xong, setXong] = useState(false);
  // L5-2: 4 số cuối SĐT sẽ thành tên đăng nhập — undefined = đang tải, null = liên kết không còn hiệu lực.
  const [sdtCuoi, setSdtCuoi] = useState<string | null | undefined>(undefined);
  const [dangGui, batDau] = useTransition();

  useEffect(() => {
    const m = /(?:^|[#&])t=([A-Za-z0-9_-]{20,200})/.exec(window.location.hash);
    if (m) setToken(m[1] ?? null);
    window.history.replaceState(null, "", window.location.pathname);
  }, []);

  useEffect(() => {
    if (!token) return;
    void xemYeuCauXacNhanAction(token).then(
      (r) => setSdtCuoi(r.sdtCuoi),
      () => setSdtCuoi(null),
    );
  }, [token]);

  if (xong) {
    return (
      <div role="status">
        <h1 style={{ fontSize: "clamp(22px,2.2vw,30px)" }}>Đã tiếp nhận xác nhận</h1>
        <p>Nếu liên kết còn hiệu lực, chúng tôi đã gửi thông tin đăng nhập tới email của bạn. Hãy kiểm tra hộp thư (kể cả thư rác). Không nhận được thư? Hãy chọn «Quên mật khẩu» và nhập số điện thoại của bạn.</p>
        <p>
          <Link href={DUONG_DANG_NHAP}>Mở trang đăng nhập</Link> · <Link href={DUONG_QUEN_MAT_KHAU}>Quên mật khẩu</Link>
        </p>
      </div>
    );
  }
  if (!token || sdtCuoi === null) {
    return (
      <div>
        <h1 style={{ fontSize: "clamp(22px,2.2vw,30px)" }}>Liên kết không hợp lệ</h1>
        <p>Liên kết không đúng, đã hết hạn hoặc đã được dùng rồi. Bạn có thể gửi lại yêu cầu tạo tài khoản gia đình, hoặc đăng nhập nếu đã có tài khoản.</p>
        <p data-testid="xac-nhan-lien-ket-loi">
          <Link href={DUONG_TAO_TAI_KHOAN_GIA_DINH}>Gửi lại yêu cầu</Link> · <Link href={DUONG_DANG_NHAP}>Đăng nhập</Link> · <Link href={DUONG_QUEN_MAT_KHAU}>Quên mật khẩu</Link>
        </p>
      </div>
    );
  }
  return (
    <div>
      <h1 style={{ fontSize: "clamp(22px,2.2vw,30px)" }}>Xác nhận tạo tài khoản gia đình</h1>
      <p>Bấm «Xác nhận» để hoàn tất. Chúng tôi sẽ gửi tên đăng nhập và mật khẩu khởi tạo tới chính email này.</p>
      {sdtCuoi ? (
        <p>
          <strong>Tài khoản sẽ được tạo cho số điện thoại kết thúc bằng {sdtCuoi}.</strong> Nếu đó không phải số của bạn, đừng bấm «Xác nhận» — hãy đóng trang này.
        </p>
      ) : null}
      <button
        type="button"
        disabled={dangGui || sdtCuoi === undefined}
        style={{ minHeight: 44, padding: "0 20px", borderRadius: 8 }}
        onClick={() =>
          batDau(async () => {
            await xacNhanTaiKhoanGiaDinhAction(token);
            setXong(true);
          })
        }
      >
        {dangGui ? "Đang xử lý…" : "Xác nhận"}
      </button>
    </div>
  );
}

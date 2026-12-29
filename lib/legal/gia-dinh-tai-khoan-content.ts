// lib/legal/gia-dinh-tai-khoan-content.ts — NỘI DUNG + PHIÊN BẢN lời đồng ý «Tạo tài khoản gia đình» (FA W4, 03/12/2026).
//
// Sổ đồng ý dùng chung bảng `SitePolicyAcceptance` (như `quy-dinh-dao-tao`), `policyKey` riêng. Dòng này còn là DẤU BỀN «tài khoản do luồng
// gia đình cấp» cho mọi cổng chặn (gác đăng nhập mật khẩu khởi tạo, guard chiếm SĐT) — KHÔNG bao giờ xoá/sửa dòng sau khi tài khoản tồn tại.
//
// ⚠️ Không import gì chạm DB / `server-only` (form client hiển thị cùng văn bản).
// ⚠️ LUẬT NÂNG PHIÊN BẢN: chữ và `GIA_DINH_TK_PHIEN_BAN` đổi trong CÙNG một commit; test ghim hash của chữ theo phiên bản.

export const GIA_DINH_TK_KEY = "GOC_GIA_DINH_TAI_KHOAN";

/** Sổ phiên bản: «2026-12-03» — bản đầu tiên. */
export const GIA_DINH_TK_PHIEN_BAN = "2026-12-03";

export const GIA_DINH_TK_TIEU_DE = "Đồng ý tạo tài khoản gia đình";

export const GIA_DINH_TK_DONG_Y: readonly string[] = [
  "Tôi đồng ý để Sata Robo tạo một tài khoản gia đình dùng chung cho DISC, Sức khỏe và Tủ sách, với tên đăng nhập là số điện thoại tôi đã nhập.",
  "Thông tin đăng nhập (mật khẩu khởi tạo dùng một lần, có hạn) được gửi tới email tôi đã nhập SAU KHI tôi bấm xác nhận trong thư xác nhận gửi tới email đó.",
  "Tôi sẽ phải đổi mật khẩu ở lần đăng nhập đầu tiên. Số điện thoại chưa được xác minh qua Zalo thì chưa được dùng để nối quà tặng hoặc hồ sơ cũ của số đó.",
  "Đồng ý này tách biệt với việc nhận tin hay đăng ký tư vấn; tôi không đồng ý các việc đó chỉ vì tạo tài khoản.",
];

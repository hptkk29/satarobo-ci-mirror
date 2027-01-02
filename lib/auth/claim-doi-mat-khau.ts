/**
 * FA W5 — claim `mustChangePassword` đưa vào JWT lúc ĐĂNG NHẬP (đường nhanh cho `proxy.ts`). THUẦN, không DB.
 *
 * Chỉ có nghĩa với PH THUẦN (vai quan hệ PARENT, không kiêm nhân viên) VÀ khi cờ cưỡng chế bật. Mọi trường hợp khác ⇒ `undefined`
 * (nhân viên giữ cơ chế layout cũ; cờ tắt ⇒ JWT y hệt trước FA W5). Cột đã nằm trong `select` sẵn có của `authorize` ⇒ KHÔNG thêm truy vấn.
 * Thẩm quyền thật vẫn là DB (`lib/auth/phai-doi-mat-khau.ts`): claim cũ/thiếu ⇒ proxy coi như không bị buộc, tầng DB vẫn chặn.
 */
export function layClaimPhaiDoiMatKhau(
  u: { role: string; roles: readonly string[]; mustChangePassword: boolean },
  cuongChe: boolean,
): boolean | undefined {
  if (!cuongChe) return undefined;
  const vai = u.roles.length > 0 ? u.roles : [u.role];
  if (u.role !== "PARENT" || !vai.every((r) => r === "PARENT")) return undefined;
  return u.mustChangePassword === true;
}

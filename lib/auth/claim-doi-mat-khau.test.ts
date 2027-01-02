import { describe, expect, it } from "vitest";
import { layClaimPhaiDoiMatKhau } from "./claim-doi-mat-khau";

describe("[FA-W5-CLAIM] claim mustChangePassword trong JWT", () => {
  const ph = { role: "PARENT", roles: ["PARENT"], mustChangePassword: true };
  it("cờ tắt ⇒ undefined (JWT y hệt trước FA W5)", () => {
    expect(layClaimPhaiDoiMatKhau(ph, false)).toBeUndefined();
  });
  it("PH thuần + cờ bật ⇒ theo cột", () => {
    expect(layClaimPhaiDoiMatKhau(ph, true)).toBe(true);
    expect(layClaimPhaiDoiMatKhau({ ...ph, mustChangePassword: false }, true)).toBe(false);
  });
  it("roles rỗng ⇒ rơi về role chính", () => {
    expect(layClaimPhaiDoiMatKhau({ role: "PARENT", roles: [], mustChangePassword: true }, true)).toBe(true);
  });
  it("nhân sự / PH kiêm nhân sự ⇒ undefined (giữ cơ chế layout cũ)", () => {
    expect(layClaimPhaiDoiMatKhau({ role: "SUPER_ADMIN", roles: ["SUPER_ADMIN"], mustChangePassword: true }, true)).toBeUndefined();
    expect(layClaimPhaiDoiMatKhau({ role: "PARENT", roles: ["PARENT", "TEACHER"], mustChangePassword: true }, true)).toBeUndefined();
  });
});

import "server-only";

import { z } from "zod";
import { anhRef, dinhNghiaKhoi } from "@/lib/public-site/kieu";
import { ChiTiet } from "./index";

/**
 * Chi tiết một vị trí (Figma 225:274539): nhãn · h1 · câu dẫn · dải thông tin · nút · ảnh · mô tả / yêu cầu / quyền lợi · quy trình · thẻ «Ứng tuyển».
 * Dữ liệu qua binding `tuyen-dung.chi-tiet`. Thẻ ứng tuyển là email/điện thoại như V2: CHƯA có form nhận hồ sơ trực tuyến (không có API ghi hồ sơ).
 */
export const khoiTuyenDungChiTiet = dinhNghiaKhoi({
  key: "pub.tuyen-dung.chi-tiet",
  version: 1,
  kind: "SECTION",
  props: z.strictObject({ anh: anhRef, anhAlt: z.string().min(1).max(160) }),
  bindings: ["tuyen-dung.chi-tiet"],
  locked: false,
  yeuCau: null,
  Component: ChiTiet,
});

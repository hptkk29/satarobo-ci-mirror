import "server-only";

import { z } from "zod";
import { dinhNghiaKhoi } from "@/lib/public-site/kieu";
import { HoSoCoSo } from "./index";

/** «Hồ sơ cơ sở» (Figma): bảng nhãn–giá trị (pháp nhân, mã số thuế, địa chỉ, giờ hoạt động…). MỌI dòng do Admin nhập. Nội dung đọc từ binding `nha-dau-tu` (SitePageContent do Admin cập nhật); mục thiếu/sai ⇒ khối ẩn. */
export const khoiNhaDauTuHoSo = dinhNghiaKhoi({
  key: "pub.nha-dau-tu.ho-so-co-so",
  version: 1,
  kind: "SECTION",
  props: z.strictObject({}),
  bindings: ["nha-dau-tu"],
  locked: false,
  yeuCau: null,
  Component: HoSoCoSo,
});

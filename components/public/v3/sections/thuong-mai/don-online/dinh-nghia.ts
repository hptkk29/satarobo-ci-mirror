import "server-only";

import { z } from "zod";
import { dinhNghiaKhoi } from "@/lib/public-site/kieu";
import { KhoiDonOnline } from "./index";

/** Trang đơn khoá online — QR + trạng thái. DTO do binding `thuong-mai.don-online` của trang dựng (đã xác minh mã tra đơn). */
export const khoiDonOnline = dinhNghiaKhoi({
  key: "pub.thuong-mai.don-online",
  version: 1,
  kind: "SECTION",
  props: z.strictObject({}),
  bindings: ["thuong-mai.don-online"],
  locked: false,
  yeuCau: null,
  Component: KhoiDonOnline,
});

import "server-only";

import { z } from "zod";
import { dinhNghiaKhoi } from "@/lib/public-site/kieu";
import { duongDan } from "../../chung/truong";
import { Robot } from "./index";

export const khoiRobotTrangChu = dinhNghiaKhoi({
  key: "pub.trang-chu.robot",
  version: 1,
  kind: "SECTION",
  props: z.strictObject({
    tieuDe: z.string().min(1).max(100),
    moTa: z.string().max(300),
    nhanLapThu: z.string().min(1).max(30),
    hrefLapThu: duongDan,
  }),
  bindings: ["trang-chu.bo-robot"],
  locked: false,
  yeuCau: null,
  Component: Robot,
});

import "server-only";

import { z } from "zod";
import { anhRef, dinhNghiaKhoi } from "@/lib/public-site/kieu";
import { lienKet } from "../../chung/truong";
import { BanDo, Chang, ChonBang } from "./index";

/** Hai trang nhóm (Lập trình Robot, SataWorld) dùng chung binding `khoa-hoc.trang` với trang chi tiết; thêm ba khối riêng. */
const chung = { version: 1, kind: "SECTION", locked: false, yeuCau: null } as const;

export const khoiKhoaHocBanDo = dinhNghiaKhoi({ ...chung, key: "pub.khoa-hoc.ban-do", bindings: ["khoa-hoc.trang"], props: z.strictObject({}), Component: BanDo });

export const khoiKhoaHocChonBang = dinhNghiaKhoi({
  ...chung,
  key: "pub.khoa-hoc.chon-bang",
  bindings: ["khoa-hoc.trang"],
  props: z.strictObject({ nutChinh: lienKet }),
  Component: ChonBang,
});

/** Ba chặng + đồng hồ + dải kết quả của SataWorld: chữ tĩnh của V2, không binding. */
export const khoiKhoaHocChang = dinhNghiaKhoi({
  ...chung,
  key: "pub.khoa-hoc.chang",
  bindings: [],
  props: z.strictObject({
    tieuDe: z.string().min(1).max(100),
    moTa: z.string().max(300),
    chang: z.array(z.strictObject({ nhan: z.string().max(60), tieuDe: z.string().max(80), moTa: z.string().max(240) })).min(1).max(4),
    dongHo: z.strictObject({ nhan: z.string().max(60), so: z.string().max(10), donVi: z.string().max(120), ghiChu: z.string().max(200) }),
    anh: anhRef,
    anhAlt: z.string().min(1).max(160),
    ketQua: z.strictObject({ nhan: z.string().max(60), muc: z.array(z.strictObject({ so: z.string().max(20), nhan: z.string().max(120) })).max(4) }),
  }),
  Component: Chang,
});

import "server-only";

import { z } from "zod";
import { anhRef, dinhNghiaKhoi } from "@/lib/public-site/kieu";
import { lienKet } from "../chung/truong";
import { CauChuyen, CoSo, Dau, DoiNgu, GiaTri, NgoaiGio, TamNhin } from "./index";

const chuoi = (n: number) => z.string().min(1).max(n);
const chung = { version: 1, kind: "SECTION", locked: false, yeuCau: null } as const;
const anhCt = z.strictObject({ anh: anhRef, alt: chuoi(160), chuThich: z.string().max(160) });
const nguoi = z.strictObject({ vaiTro: chuoi(40), ten: chuoi(80), chucDanh: chuoi(160), ds: z.array(chuoi(200)).min(1).max(6), anh: anhRef.nullable(), anhAlt: chuoi(160) });

/** Các khối trang `/ve-chung-toi` (Figma «SRD · 06», khung 225:272573). Chữ tĩnh của V2 vào props; chỉ khối cơ sở đọc binding. */
export const khoiGioiThieuDau = dinhNghiaKhoi({
  ...chung,
  key: "pub.gioi-thieu.dau",
  bindings: [],
  props: z.strictObject({ tieuDe: chuoi(100), moTa: z.string().max(300), anh: anhRef, anhAlt: chuoi(160), chuThich: z.string().max(100), nutChinh: lienKet, nutPhu: lienKet }),
  Component: Dau,
});

export const khoiGioiThieuCauChuyen = dinhNghiaKhoi({
  ...chung,
  key: "pub.gioi-thieu.cau-chuyen",
  bindings: [],
  props: z.strictObject({
    nhan: chuoi(60),
    tieuDe: chuoi(120),
    trich: chuoi(300),
    doanDau: chuoi(400),
    ds: z.array(chuoi(240)).min(1).max(5),
    doanCuoi: chuoi(300),
    anh: anhRef,
    anhAlt: chuoi(160),
    chuThich: z.string().max(160),
  }),
  Component: CauChuyen,
});

export const khoiGioiThieuNgoaiGio = dinhNghiaKhoi({
  ...chung,
  key: "pub.gioi-thieu.ngoai-gio",
  bindings: [],
  props: z.strictObject({ tieuDe: chuoi(80), moTa: z.string().max(240), anh: z.array(anhCt).min(1).max(3) }),
  Component: NgoaiGio,
});

export const khoiGioiThieuTamNhin = dinhNghiaKhoi({
  ...chung,
  key: "pub.gioi-thieu.tam-nhin",
  bindings: [],
  props: z.strictObject({ tieuDe: chuoi(80), moTa: z.string().max(300), muc: z.array(z.strictObject({ nhan: chuoi(40), noiDung: chuoi(400) })).min(1).max(3) }),
  Component: TamNhin,
});

export const khoiGioiThieuGiaTri = dinhNghiaKhoi({
  ...chung,
  key: "pub.gioi-thieu.gia-tri",
  bindings: [],
  props: z.strictObject({ tieuDe: chuoi(80), muc: z.array(z.strictObject({ ten: chuoi(40), anh: chuoi(40), moTa: chuoi(240) })).min(1).max(6) }),
  Component: GiaTri,
});

export const khoiGioiThieuDoiNgu = dinhNghiaKhoi({
  ...chung,
  key: "pub.gioi-thieu.doi-ngu",
  bindings: [],
  props: z.strictObject({ tieuDe: chuoi(80), loiTrich: chuoi(160), trichDan: chuoi(80), nguoiChinh: nguoi, dongSangLap: z.array(nguoi).max(4) }),
  Component: DoiNgu,
});

export const khoiGioiThieuCoSo = dinhNghiaKhoi({ ...chung, key: "pub.gioi-thieu.co-so", bindings: ["gioi-thieu.co-so"], props: z.strictObject({}), Component: CoSo });

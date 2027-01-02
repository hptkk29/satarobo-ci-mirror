/** Renderer của từng món trong bộ «Con lớn lên mỗi ngày»: khoá = `MonQua.id`. */
import type { RendererMonQua } from "../kieu";
import { BangThoiQuen, BoTheHoatDong, CamNang, Lich30Ngay, ThuocDo } from "./mon";

export const MON_QUA_SUC_KHOE: Readonly<Record<string, RendererMonQua>> = {
  "bang-thoi-quen": BangThoiQuen,
  "lich-30-ngay": Lich30Ngay,
  "the-hoat-dong": BoTheHoatDong,
  "thuoc-do": ThuocDo,
  "cam-nang-thoi-quen": CamNang,
};

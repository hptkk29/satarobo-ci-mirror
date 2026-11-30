"use client";

/** Dựng ảnh hồ sơ ngay trong trình duyệt rồi tải về. Không gửi dữ liệu của con đi đâu, không ghi kho, tên tệp không mang tên con hay kết quả. */
import { DUONG_DAN_ROBOT } from "@/components/public/disc/v2/robot";
import type { MaNhom } from "@/lib/disc/ket-qua-cong-khai/kieu";
import type { TrangHoSo } from "@/lib/goc-gia-dinh/qua/disc-ho-so";
import { boTri, RONG_ANH_HO_SO, tiLeAnToan, veLenh } from "@/lib/goc-gia-dinh/qua/disc-ho-so-anh";
import { DUONG_DAN_LOGO_TRON, type AnhVe, type ButVe } from "@/lib/goc-gia-dinh/qua/disc-ve";
import { napAnh, taiVe } from "./tai-anh";

export const TEN_TEP_HO_SO = "ho-so-robot-satarobo.png";
export const TEN_TEP_GIOI_THIEU = "gioi-thieu-robot-satarobo.png";

export async function taiAnhHoSo(trang: readonly TrangHoSo[], tenTep: string): Promise<void> {
  const MA: readonly MaNhom[] = ["D", "I", "S", "C"];
  const [logo, ...robot] = await Promise.all([napAnh(DUONG_DAN_LOGO_TRON), ...MA.map((m) => napAnh(DUONG_DAN_ROBOT(m)))]);
  const anh: Partial<Record<MaNhom | "logo", AnhVe>> = { logo };
  MA.forEach((m, i) => (anh[m] = robot[i]));
  await document.fonts?.ready;
  const font = getComputedStyle(document.body).fontFamily || "sans-serif";

  const nhap = document.createElement("canvas").getContext("2d");
  if (!nhap) throw new Error("canvas");
  const { lenh, cao } = boTri(nhap as unknown as ButVe, trang, font);

  const tyLe = tiLeAnToan(cao);
  const cv = document.createElement("canvas");
  cv.width = Math.floor(RONG_ANH_HO_SO * tyLe);
  cv.height = Math.floor(cao * tyLe);
  const but = cv.getContext("2d");
  if (!but) throw new Error("canvas");
  but.scale(tyLe, tyLe);
  veLenh(but as unknown as ButVe, lenh, cao, anh);
  const png = await new Promise<Blob>((ok, hong) => cv.toBlob((b) => (b ? ok(b) : hong(new Error("png"))), "image/png"));
  taiVe(png, tenTep, "ho-so-robot");
}

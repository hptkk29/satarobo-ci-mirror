/** Những món còn nằm trong luồng ba món quà. Dùng ở MỌI chỗ mời, cấp mới và bày kho; đường mở lại món đã nhận KHÔNG đi qua đây. */
import { isDiscGiaDinhV3Enabled } from "@/lib/flags";
import type { BoQua } from "../hop-dong";
import { boMonRobotCu } from "./disc";
import { boMonTuSachCu } from "./tu-sach";

export const boMonTrongLuong = (bo: BoQua): BoQua => boMonTuSachCu(isDiscGiaDinhV3Enabled() ? boMonRobotCu(bo) : bo);

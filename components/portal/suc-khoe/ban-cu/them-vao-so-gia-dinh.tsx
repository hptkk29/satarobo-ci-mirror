"use client";
/** Người có ở Sức khỏe mà Sổ gia đình DISC chưa có: phụ huynh bấm thì chuyển TÊN GỌI, VAI, NĂM SINH sang form của DISC. Số đo và khảo sát ở lại Sức khỏe. */
import Link from "next/link";
import { guiSangDisc, tenGoiNgan, trungTen } from "@/lib/portal/nguoi-nha";
import type { NguoiCong } from "@/lib/suc-khoe/so-cong";
import { NUT_PHU } from "../kieu";
import type { NguoiNhaChung } from "./vm";

export function ThemVaoSoGiaDinh({ nguoi, nguoiNha, baoTin }: { nguoi: NguoiCong | null; nguoiNha: NguoiNhaChung; baoTin: (t: string) => void }) {
  if (!nguoi || !nguoiNha?.coDisc || nguoiNha.ds.some((g) => trungTen(g.ten, nguoi.ten) || trungTen(tenGoiNgan(g.ten), nguoi.ten))) return null;
  return (
    <div className="mx-auto mt-4 flex w-full max-w-[1160px] flex-wrap items-center gap-3 rounded-2xl border border-border bg-card p-4 text-sm leading-[22px] text-foreground">
      <span className="min-w-0 flex-[1_1_260px]">{nguoi.ten} chưa có trong Sổ gia đình của DISC. Khi thêm, chỉ tên gọi, vai trò và năm sinh được chuyển sang; số đo và khảo sát ở lại Sức khỏe.</span>
      <Link
        href="/portal/disc?muc=thanh-vien"
        className={`${NUT_PHU} inline-flex items-center`}
        onClick={(e) => {
          if (guiSangDisc(nguoi)) return;
          e.preventDefault();
          baoTin("Trình duyệt này không cho chuyển thông tin. Ba mẹ thêm người này ở DISC, mục Thành viên nhé.");
        }}
      >
        Thêm vào Sổ gia đình
      </Link>
    </div>
  );
}

import "server-only";

/**
 * PS-v3 — binding miền TUYỂN DỤNG. Dữ liệu THẬT như V2: `JobPosting` OPEN (`lib/db` — trang public được đọc, WEB-02). Tự bắt lỗi nguồn: lỗi DB ⇒ danh sách rỗng.
 * Bảng đối chiếu `ROUTES.tsv` ↔ binding: `db.jobPosting` ✔ · `lib/locations` (email HR) ✔ · `lib/seo/jsonld` (ở page.tsx) ✔ ·
 * BỎ `lib/page-images` + `db.sitePageContent` (khoá `hero-image-url` của trang tuyen-dung): hero V3 dùng ảnh thiết kế qua `PubAnh` (admin vẫn thay được ảnh thiết kế theo id); ghi nhận ở PR.
 * Chưa có form nhận hồ sơ trực tuyến (không có API ghi JobApplication) ⇒ ứng tuyển bằng email/điện thoại như V2.
 */
import { db } from "@/lib/db";
import { HR_CONTACT } from "@/lib/data/job-options";
import { formatDateVN } from "@/lib/format/date";
import {
  cacBuocUngTuyen,
  dinhDangLuong,
  laViTriGiangDay,
  tabLocTuDuLieu,
  tachDoan,
  TIEU_DE_THU_CHU_DONG,
  tieuDeThuUngTuyen,
  tomTatMoTa,
} from "@/lib/jobs/viec-lam-thuan";
import { SATA_ROBO_CONTACT } from "@/lib/locations";
import { SO_TAB_TOI_DA, chiTietViecLamDto, danhSachViecLamDto, type ChiTietViecLamDto, type DanhSachViecLamDto } from "./tuyen-dung-dto";

const EMAIL_HR = SATA_ROBO_CONTACT.emails.recruitment;
const NHAN_KINH_NGHIEM: Record<string, string> = {
  ENTRY: "Mới ra trường",
  JUNIOR: "1-2 năm kinh nghiệm",
  MID: "3-5 năm kinh nghiệm",
  SENIOR: "5+ năm kinh nghiệm",
  EXPERT: "Chuyên gia 10+ năm",
};

const chiSo = (tabs: { key: string }[], v: string | null) => {
  const k = v?.trim().toLocaleLowerCase("vi");
  return k ? tabs.findIndex((t) => t.key === k) : -1;
};

const truyVan = () =>
  db.jobPosting.findMany({
    where: { status: "OPEN" },
    orderBy: [{ updatedAt: "desc" }],
    take: 200,
    select: { slug: true, title: true, department: true, location: true, type: true, salary: true, salaryMin: true, salaryMax: true, salaryNote: true, description: true, closesAt: true },
  });

export async function docDanhSachViecLam(): Promise<DanhSachViecLamDto> {
  let jobs: Awaited<ReturnType<typeof truyVan>> = [];
  try {
    jobs = await truyVan();
  } catch {
    // lỗi nguồn ⇒ danh sách rỗng (binding không ném: DungTrang ném cả trang nếu loader ném)
  }
  const tabHT = tabLocTuDuLieu(jobs.map((j) => j.type)).slice(0, SO_TAB_TOI_DA);
  const tabDD = tabLocTuDuLieu(jobs.map((j) => j.location)).slice(0, SO_TAB_TOI_DA);
  return danhSachViecLamDto.parse({
    email: EMAIL_HR,
    linkGuiCv: `mailto:${EMAIL_HR}?subject=${encodeURIComponent(TIEU_DE_THU_CHU_DONG)}`,
    tieuDeThuChuDong: TIEU_DE_THU_CHU_DONG,
    tabHinhThuc: tabHT.map((t) => ({ nhan: t.label })),
    tabDiaDiem: tabDD.map((t) => ({ nhan: t.label })),
    viTri: jobs.map((j) => ({
      slug: j.slug,
      tieuDe: j.title,
      boPhan: j.department,
      diaDiem: j.location,
      hinhThuc: j.type,
      luong: dinhDangLuong(j),
      tomTat: tomTatMoTa(j.description),
      hanNop: j.closesAt ? formatDateVN(j.closesAt) : null,
      chiSoHinhThuc: chiSo(tabHT, j.type),
      chiSoDiaDiem: chiSo(tabDD, j.location),
    })),
  });
}

/** Một tin tuyển dụng (đã lấy ở `page.tsx`, KHÔNG truy vấn lại) → DTO. `khac` = vị trí khác đang tuyển (tối đa 3). */
type TinTuyenDung = {
  title: string;
  department: string | null;
  openings: number;
  description: string;
  responsibilities: string[];
  requirements: string[];
  benefits: string[];
  location: string | null;
  type: string | null;
  workingHours: string | null;
  experienceLevel: string | null;
  closesAt: Date | null;
  salary: string | null;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryNote: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
};

export function dtoChiTietViecLam(job: TinTuyenDung, khac: { slug: string; title: string; department: string | null; location: string | null }[]): ChiTietViecLamDto {
  const email = job.contactEmail ?? EMAIL_HR;
  const dienThoai = job.contactPhone ?? HR_CONTACT.phone;
  const luong = dinhDangLuong(job);
  const thongTin = [
    job.location ? { nhan: "Địa điểm", giaTri: job.location } : null,
    job.type ? { nhan: "Hình thức", giaTri: job.type } : null,
    job.workingHours ? { nhan: "Giờ làm việc", giaTri: job.workingHours } : null,
    job.experienceLevel ? { nhan: "Kinh nghiệm", giaTri: NHAN_KINH_NGHIEM[job.experienceLevel] ?? job.experienceLevel } : null,
    luong ? { nhan: "Mức lương", giaTri: luong } : null,
    job.closesAt ? { nhan: "Hạn nộp", giaTri: formatDateVN(job.closesAt) } : null,
  ].filter((x): x is { nhan: string; giaTri: string } => x !== null);
  return chiTietViecLamDto.parse({
    tieuDe: job.title,
    boPhan: job.department,
    soLuong: Math.max(1, job.openings),
    tomTat: tomTatMoTa(job.description, 180),
    thongTin,
    doanMoTa: tachDoan(job.description),
    khoi: [
      { tieuDe: "Mô tả công việc", muc: job.responsibilities },
      { tieuDe: "Yêu cầu ứng viên", muc: job.requirements },
      { tieuDe: "Quyền lợi", muc: job.benefits },
    ].filter((k) => k.muc.length > 0),
    quyTrinh: cacBuocUngTuyen(laViTriGiangDay(job.title, job.department)),
    email,
    linkEmail: `mailto:${email}?subject=${encodeURIComponent(tieuDeThuUngTuyen(job.title))}`,
    dienThoai,
    dienThoaiTho: (job.contactPhone ?? HR_CONTACT.phoneRaw).replace(/\D/g, ""),
    khac: khac.map((v) => ({ slug: v.slug, tieuDe: v.title, boPhan: v.department, diaDiem: v.location })),
  });
}

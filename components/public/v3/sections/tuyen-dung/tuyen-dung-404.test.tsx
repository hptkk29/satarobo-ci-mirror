// [PUB3-TD-07] ĐIỂM VÀO THẬT của chi tiết: tin ĐÃ ĐÓNG hoặc không tồn tại ⇒ 404 (notFound) trước khi rẽ nhánh theo cờ, kể cả khi cờ V3 BẬT. Gọi thẳng hàm mặc định của page.tsx.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mockDb = vi.hoisted(() => ({ jobPosting: { findUnique: vi.fn(), findMany: vi.fn() } }));
vi.mock("@/lib/db", () => ({ db: mockDb }));

const tin = (status: string) => ({
  slug: "giao-vien",
  title: "Giáo viên",
  status,
  department: null,
  openings: 1,
  description: "Mô tả.",
  responsibilities: [],
  requirements: [],
  benefits: [],
  location: null,
  type: null,
  workingHours: null,
  experienceLevel: null,
  closesAt: null,
  salary: null,
  salaryMin: null,
  salaryMax: null,
  salaryNote: null,
  contactEmail: null,
  contactPhone: null,
});

const laNotFound = (e: unknown) => String((e as { digest?: string })?.digest ?? "").includes("404");

describe("[PUB3-TD-07] chi tiết: điểm vào 404 (QA #1339)", () => {
  beforeEach(() => {
    mockDb.jobPosting.findUnique.mockReset();
    mockDb.jobPosting.findMany.mockReset().mockResolvedValue([]);
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it.each([
    ["đã đóng (CLOSED)", "CLOSED"],
    ["nháp (DRAFT)", "DRAFT"],
  ])("[PUB3-TD-07a] tin %s ⇒ notFound, KHÔNG dựng thân V3 dù cờ BẬT", async (_ten, status) => {
    vi.stubEnv("PUBLIC_V3_ROUTES", "tuyen-dung.chi-tiet");
    mockDb.jobPosting.findUnique.mockResolvedValue(tin(status));
    const { default: Trang } = await import("../../../../../app/(public)/tuyen-dung/[slug]/page");
    const kq = await Trang({ params: Promise.resolve({ slug: "giao-vien" }) }).then(
      () => "KHONG-NEM",
      (e) => (laNotFound(e) ? "404" : `LOI-KHAC:${String(e)}`),
    );
    expect(kq).toBe("404");
  });

  it("[PUB3-TD-07b] slug không tồn tại ⇒ notFound", async () => {
    vi.stubEnv("PUBLIC_V3_ROUTES", "tuyen-dung.chi-tiet");
    mockDb.jobPosting.findUnique.mockResolvedValue(null);
    const { default: Trang } = await import("../../../../../app/(public)/tuyen-dung/[slug]/page");
    const kq = await Trang({ params: Promise.resolve({ slug: "khong-co" }) }).then(
      () => "KHONG-NEM",
      (e) => (laNotFound(e) ? "404" : `LOI-KHAC:${String(e)}`),
    );
    expect(kq).toBe("404");
  });

  it("[PUB3-TD-07c] ĐỐI CHỨNG: tin MỞ (OPEN) KHÔNG bị 404 (để biết hai ca trên đỏ/xanh vì đúng lý do)", async () => {
    vi.stubEnv("PUBLIC_V3_ROUTES", "tuyen-dung.chi-tiet");
    mockDb.jobPosting.findUnique.mockResolvedValue(tin("OPEN"));
    const { default: Trang } = await import("../../../../../app/(public)/tuyen-dung/[slug]/page");
    const kq = await Trang({ params: Promise.resolve({ slug: "giao-vien" }) }).then(
      () => "KHONG-NEM",
      (e) => (laNotFound(e) ? "404" : `LOI-KHAC:${String(e)}`),
    );
    expect(kq).toBe("KHONG-NEM");
  });
});

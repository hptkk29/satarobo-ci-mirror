// @vitest-environment node
/**
 * EL-08 — action soạn khoá, chạy qua `runAction` thật.
 *
 * Ticket này chở **chỉ số cổng GĐ1**: *"Trưởng phòng Đào tạo tự tạo trọn một khoá
 * đầu-cuối trong ≤60 phút, 0 lần nhờ lập trình viên"*. Nên case nào ở đây cũng
 * quy về một câu hỏi: thao tác này có thất bại theo kiểu khiến người soạn phải đi
 * gọi lập trình viên không?
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

const h = vi.hoisted(() => ({
  can: vi.fn(() => true),
  audit: vi.fn(async () => undefined),
  khoa: { id: "c1", code: "K.001", title: "Khoá A", status: "DRAFT", programId: null } as unknown,
  banNhap: null as unknown,
  banMoiNhat: null as unknown,
  taoBan: vi.fn(async (_a: { data: Record<string, unknown> }) => ({
    id: "v1",
    major: 1,
    minor: 0,
    status: "DRAFT",
  })),
  capNhatBan: vi.fn(async (_a: { where: unknown; data: Record<string, unknown> }) => ({})),
  capNhatKhoa: vi.fn(async (_a: { where: unknown; data: Record<string, unknown> }) => ({})),
  modules: [] as unknown[],
  lessons: [] as unknown[],
  links: [] as unknown[],
  suaChuong: vi.fn(async (_a: { where: { id: string }; data: { orderIndex: number } }) => ({})),
  suaBai: vi.fn(async (_a: { where: { id: string }; data: { orderIndex: number } }) => ({})),
  upsertLink: vi.fn(async (_a: { where: unknown; update: Record<string, unknown> }) => ({})),
  /** B-11 — dòng phiên bản của bản nháp mà cổng ghi trả về (thứ tự / cờ bắt buộc ghi lên ĐÂY, không lên bài). */
  dongNhap: [] as { id: string; lessonId: string; moduleOrder?: number | null; lesson?: { moduleId: string } }[],
  suaDong: vi.fn(async (_a: { where: { id: string }; data: Record<string, unknown> }) => ({})),
}));

// B-11 — `moBanNhap` (mở bản nháp tường minh, khoá khoá học) có test DB riêng (`tests/elearning/b11-sao-chep-khi-ghi-db.test.ts`).
vi.mock("@/lib/elearning/sao-chep-khi-ghi", () => ({
  moBanNhap: async () => ({ id: "v1", major: 1, minor: 0 }),
}));

vi.mock("@/lib/auth/can", () => ({ can: h.can }));
vi.mock("@/lib/audit/audit-log", () => ({ writeAudit: h.audit }));

const tx = {
  trnModule: {
    update: h.suaChuong,
    findMany: vi.fn(async () => h.modules),
    findFirst: vi.fn(async () => ({ courseId: "c1" })),
  },
  // `chupBan` (P5a) chạy trong giao dịch của bước tiến: ở đây chỉ cần nó KHÔNG làm gì (nội dung chụp được đo ở `[VDK-DB-*]` trên Postgres thật).
  trnLesson: { update: h.suaBai, findMany: vi.fn(async () => []) },
  trnCourseVersionLesson: {
    findMany: vi.fn(async () => h.dongNhap),
    create: vi.fn(async () => ({})),
    update: h.suaDong,
    delete: vi.fn(async () => ({})),
  },
  trnCourseVersion: {
    update: h.capNhatBan,
    findUnique: vi.fn(async () => ({ status: "DRAFT", clonedFromVersionId: null, publishedAt: null })),
    count: vi.fn(async () => 0),
  },
  trnCourse: { update: h.capNhatKhoa },
};

vi.mock("@/lib/db-scope", () => ({
  scopedDb: () => ({
    trnCourse: { findFirst: vi.fn(async () => h.khoa), update: h.capNhatKhoa },
    trnCourseVersion: {
      findFirst: vi.fn(async (a: { where: { status?: unknown } }) =>
        JSON.stringify(a.where).includes("DRAFT") && !JSON.stringify(a.where).includes("in")
          ? h.banNhap
          : (h.banNhap ?? h.banMoiNhat),
      ),
      create: h.taoBan,
      update: h.capNhatBan,
      count: vi.fn(async () => 0),
      // B-11 — dàn bài đọc theo cây sống khi bản chưa tường minh (không `clonedFromVersionId`, chưa chụp).
      findUnique: vi.fn(async () => ({ clonedFromVersionId: null })),
    },
    trnCourseVersionLesson: {
      findMany: vi.fn(async () => h.links),
      upsert: h.upsertLink,
      create: vi.fn(async () => ({})),
      count: vi.fn(async () => 0),
    },
    trnModule: {
      findMany: vi.fn(async () => h.modules),
      findFirst: vi.fn(async () => h.modules[0] ?? null),
      update: h.suaChuong,
    },
    trnLesson: {
      // Các ca vòng đời dựng `h.modules[].lessons` (dạng lồng); `docDanBai` đọc bài PHẲNG kèm `moduleId`.
      findMany: vi.fn(async () =>
        h.lessons.length
          ? h.lessons
          : (h.modules as { id: string; lessons?: unknown[] }[]).flatMap((m) => (m.lessons ?? []).map((l) => ({ ...(l as object), moduleId: m.id }))),
      ),
      findFirst: vi.fn(async () => h.lessons[0] ?? null),
      update: h.suaBai,
    },
    $transaction: async (fn: (t: unknown) => Promise<unknown>) => fn(tx),
  }),
}));

import { runAction } from "@/lib/actions/factory";
import {
  cauHinhSapThuTu,
  cauHinhDatBatBuoc,
  cauHinhVongDoiKhoa,
} from "@/lib/elearning/course-authoring";

const ACTOR = {
  userId: "u-dt",
  isSuperAdmin: false,
  isHoLevel: true,
  orgRoles: [],
  permissions: [],
  visibleCenterIds: [],
  visibleOrgUnitIds: [],
  grantsAllow: new Set<string>(),
  assignedClassIds: new Set<string>(),
} as unknown as Parameters<typeof runAction>[1];

beforeEach(() => {
  h.can.mockReturnValue(true);
  h.khoa = { id: "c1", code: "K.001", title: "Khoá A", status: "DRAFT", programId: null };
  h.banNhap = { id: "v1", major: 1, minor: 0, status: "DRAFT" };
  h.banMoiNhat = null;
  h.modules = [];
  h.lessons = [];
  h.links = [];
  h.suaChuong.mockClear();
  h.suaBai.mockClear();
  h.capNhatBan.mockClear();
  h.capNhatKhoa.mockClear();
  h.upsertLink.mockClear();
  h.suaDong.mockClear();
  h.dongNhap = [];
});

describe("kéo thả — thứ tự CHƯƠNG và BÀI là của BẢN NHÁP (B-11 / B-11b)", () => {
  const dungChuong = () => {
    h.modules = [
      { id: "a", orderIndex: 0 },
      { id: "b", orderIndex: 1 },
      { id: "c", orderIndex: 2 },
    ];
    h.dongNhap = [
      { id: "r-a", lessonId: "la", moduleOrder: null, lesson: { moduleId: "a" } },
      { id: "r-b", lessonId: "lb", moduleOrder: null, lesson: { moduleId: "b" } },
      { id: "r-c", lessonId: "lc", moduleOrder: null, lesson: { moduleId: "c" } },
    ] as never;
  };
  const keo = (id: string, viTriMoi: number) =>
    runAction(cauHinhSapThuTu, ACTOR, { loai: "CHUONG", parentId: "c1", id, viTriMoi }, { actorName: "Đào tạo" });

  it("🔴 ghi `moduleOrder` lên DÒNG PHIÊN BẢN của bản nháp; KHÔNG đụng bảng chương (người đang học bản đã phát hành giữ nguyên thứ tự chương)", async () => {
    dungChuong();
    const { res } = await keo("c", 0);
    expect(res.ok).toBe(true);
    expect(h.suaChuong).not.toHaveBeenCalled();
    const ghi = Object.fromEntries(h.suaDong.mock.calls.map((c) => [c[0].where.id, c[0].data.moduleOrder]));
    expect(ghi).toEqual({ "r-a": 1, "r-b": 2, "r-c": 0 });
  });

  it("thứ tự mới trả về đúng", async () => {
    dungChuong();
    const { res } = await keo("c", 0);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.data.thuTu).toEqual(["c", "a", "b"]);
  });

  it("đã sắp lại một lần: lần kéo kế tiếp tính từ thứ tự CỦA BẢN (không quay về thứ tự cột chương)", async () => {
    dungChuong();
    h.dongNhap = [
      { id: "r-a", lessonId: "la", moduleOrder: 1, lesson: { moduleId: "a" } },
      { id: "r-b", lessonId: "lb", moduleOrder: 2, lesson: { moduleId: "b" } },
      { id: "r-c", lessonId: "lc", moduleOrder: 0, lesson: { moduleId: "c" } },
    ] as never;
    const { res } = await keo("b", 0);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.data.thuTu).toEqual(["b", "c", "a"]); // từ c,a,b kéo b lên đầu
  });

  it("🔴 sắp BÀI ghi lên DÒNG PHIÊN BẢN của bản nháp (B-11), không đụng bảng bài và không đụng bảng chương", async () => {
    // Thứ tự bài là của phiên bản: sửa cột của bài là đổi thứ tự dưới chân người đang học bản đã phát hành.
    h.dongNhap = [
      { id: "r-x", lessonId: "x" },
      { id: "r-y", lessonId: "y" },
    ];
    const { res } = await runAction(
      cauHinhSapThuTu,
      ACTOR,
      { loai: "BAI", parentId: "m1", id: "y", viTriMoi: 0 },
      { actorName: "Đào tạo" },
    );
    expect(res.ok).toBe(true);
    expect(h.suaBai).not.toHaveBeenCalled();
    expect(h.suaChuong).not.toHaveBeenCalled();
    const ghi = Object.fromEntries(h.suaDong.mock.calls.map((c) => [c[0].where.id, c[0].data.orderIndex]));
    expect(ghi).toEqual({ "r-y": 0, "r-x": 1 });
  });
});

describe("bắt buộc / tuỳ chọn ghi lên BẢN NHÁP", () => {
  it("sửa cờ đi qua `TrnCourseVersionLesson` của bản nháp", async () => {
    // Cờ nằm trên bài thì mọi phiên bản dùng chung một câu trả lời — xoá luôn lý
    // do tồn tại của phiên bản.
    h.dongNhap = [{ id: "r-b1", lessonId: "b1" }];
    const { res } = await runAction(
      cauHinhDatBatBuoc,
      ACTOR,
      { courseId: "c1", lessonId: "b1", required: false },
      { actorName: "Đào tạo" },
    );
    expect(res.ok).toBe(true);
    expect(h.suaDong.mock.calls[0]?.[0]).toEqual({ where: { id: "r-b1" }, data: { required: false } });
    // B-11: không còn `upsert` — bài không nằm trong bản nháp thì từ chối, không tự tạo dòng cho bài lạ.
    expect(h.upsertLink).not.toHaveBeenCalled();
  });

  it("🔴 bài KHÔNG nằm trong bản nháp ⇒ NOT_FOUND, không ghi gì", async () => {
    h.dongNhap = [];
    const { res } = await runAction(
      cauHinhDatBatBuoc,
      ACTOR,
      { courseId: "c1", lessonId: "bai-la", required: false },
      { actorName: "Đào tạo" },
    );
    expect(res.ok).toBe(false);
    if (res.ok) return;
    expect(res.error.code).toBe("NOT_FOUND");
    expect(h.suaDong).not.toHaveBeenCalled();
  });
});

describe("vòng đời xuất bản", () => {
  const danBaiDu = () => {
    h.modules = [
      {
        id: "m1",
        title: "Chương 1",
        lessons: [{ id: "b1", title: "Bài 1", kind: "READ", contentMd: "Nội dung" }],
      },
    ];
    h.links = [{ lessonId: "b1", required: true }];
  };

  const di = (hanhDong: string, reason: string | null = "Đợt tháng 9") =>
    runAction(cauHinhVongDoiKhoa, ACTOR, { courseId: "c1", hanhDong }, {
      actorName: "Đào tạo",
      reason,
    });

  it("dàn bài đủ ⇒ gửi duyệt được", async () => {
    danBaiDu();
    const { res } = await di("GUI_DUYET");
    expect(res.ok).toBe(true);
    expect(h.capNhatBan.mock.calls[0]?.[0].data.status).toBe("PENDING_REVIEW");
  });

  it("chương RỖNG ⇒ chặn ngay ở gửi duyệt, và trả về danh sách lỗi", async () => {
    h.modules = [{ id: "m1", title: "Chương 1", lessons: [] }];
    const { res } = await di("GUI_DUYET");
    expect(res.ok).toBe(false);
    if (res.ok) return;
    expect(res.error.code).toBe("CAN_DAN_BAI_HOP_LE");
    expect(h.capNhatBan).not.toHaveBeenCalled();
  });

  it("không bài nào bắt buộc ⇒ chặn", async () => {
    h.modules = [
      {
        id: "m1",
        title: "C1",
        lessons: [{ id: "b1", title: "B1", kind: "READ", contentMd: "x" }],
      },
    ];
    h.links = [{ lessonId: "b1", required: false }];
    const { res } = await di("GUI_DUYET");
    expect(res.ok).toBe(false);
  });

  it("XUẤT BẢN cũng đổi trạng thái KHOÁ, không chỉ phiên bản", async () => {
    // Khoá còn DRAFT thì nó không hiện ở màn giao bài — người soạn xuất bản xong
    // vẫn không giao được, và không hiểu vì sao.
    danBaiDu();
    h.banNhap = { id: "v1", major: 1, minor: 0, status: "APPROVED" };
    const { res } = await di("XUAT_BAN");
    expect(res.ok).toBe(true);
    expect(h.capNhatKhoa.mock.calls[0]?.[0].data.status).toBe("PUBLISHED");
  });

  it("bắt buộc nhập lý do", async () => {
    danBaiDu();
    const { res } = await di("GUI_DUYET", null);
    expect(res.ok).toBe(false);
    expect(h.capNhatBan).not.toHaveBeenCalled();
  });

  it("thiếu quyền XUẤT BẢN ⇒ từ chối", async () => {
    // Quyền xuất bản KHÁC quyền soạn: người soạn không tự quyết được lúc nào nội
    // dung của mình đi ra với cả công ty.
    danBaiDu();
    h.can.mockReturnValue(false);
    const { res } = await di("GUI_DUYET");
    expect(res.ok).toBe(false);
  });
});

/**
 * [VID-LC] CỔNG NGUỒN VIDEO ĐI QUA ĐÚNG BA BƯỚC CỦA VÒNG ĐỜI — GUI_DUYET, DUYET, XUAT_BAN.
 *
 * Cổng `BAI_VIDEO_CHUA_CO_NGUON` nằm trong `kiemDanBai`, còn `chuyenTrangThai` chỉ nhận một cờ
 * `danBaiHopLe`. Test thuần của từng hàm xanh dù dây nối giữa chúng đứt; đây là ca chạy qua
 * `runAction` thật cho CẢ BA hành động, mỗi hành động từ đúng trạng thái xuất phát của nó.
 *
 * Mỗi ca "bị chặn" đi cặp với một ca "qua được" CÙNG fixture, chỉ khác đúng một trường nguồn —
 * để việc bị chặn chỉ có thể do cổng video, không do thiếu chương/thiếu bài bắt buộc.
 */
describe("[VID-LC] vòng đời với bài VIDEO — nguồn là điều kiện qua cổng", () => {
  type Bai = Record<string, unknown>;
  const dungDanBai = (bai: Bai) => {
    h.modules = [
      {
        id: "m1",
        title: "Chương 1",
        lessons: [{ id: "bv", title: "Bài video", kind: "VIDEO", contentMd: null, ...bai }],
      },
    ];
    h.links = [{ lessonId: "bv", required: true }];
  };
  /** Ba hành động có cổng, mỗi cái từ trạng thái xuất phát hợp lệ của nó. */
  const BA_BUOC = [
    ["GUI_DUYET", "DRAFT", "PENDING_REVIEW"],
    ["DUYET", "PENDING_REVIEW", "APPROVED"],
    ["XUAT_BAN", "APPROVED", "PUBLISHED"],
  ] as const;
  /**
   * Fixture gắn chương trình (lịch sử: khi còn cổng phụ đề C10, khoá chưa gắn chương trình bị chặn
   * `CHUA_BIET_KHOA_CO_BAT_BUOC`). Cổng đó đã bỏ (Owner 13/12/2026) — xem [C10-BO-ACT] bên dưới.
   */
  const datChuongTrinh = (natureTag: string) => {
    h.khoa = { id: "c1", code: "K.001", title: "Khoá A", status: "DRAFT", programId: "p1", program: { natureTag } };
  };
  beforeEach(() => datChuongTrinh("OPTIONAL"));
  const di = (hanhDong: string, tu: string) => {
    h.banNhap = { id: "v1", major: 1, minor: 0, status: tu };
    return runAction(cauHinhVongDoiKhoa, ACTOR, { courseId: "c1", hanhDong }, {
      actorName: "Đào tạo",
      reason: "Đợt tháng 10",
    });
  };

  const NGUON_HOP_LE: [string, Bai][] = [
    ["MP4 (videoKey + thời lượng)", { videoKey: "elearning/master/bv/a.mp4", durationSec: 19 }],
    ["YouTube (youtubeId + thời lượng)", { youtubeId: "dQw4w9WgXcQ", youtubePhuDe: true, durationSec: 19 }],
  ];
  const NGUON_HONG: [string, Bai][] = [
    ["không có nguồn nào", { durationSec: 19 }],
    ["videoKey rỗng", { videoKey: "", durationSec: 19 }],
    ["youtubeId toàn khoảng trắng", { youtubeId: "   ", durationSec: 19 }],
    ["có nguồn MP4 nhưng thiếu thời lượng", { videoKey: "elearning/master/bv/a.mp4", durationSec: null }],
    ["có nguồn YouTube nhưng thời lượng 0", { youtubeId: "dQw4w9WgXcQ", durationSec: 0 }],
  ];

  for (const [hanhDong, tu, toi] of BA_BUOC) {
    for (const [ten, bai] of NGUON_HOP_LE) {
      it(`${hanhDong}: bài VIDEO có ${ten} ⇒ QUA, version sang ${toi}`, async () => {
        dungDanBai(bai);
        const { res } = await di(hanhDong, tu);
        expect(res.ok).toBe(true);
        expect(h.capNhatBan.mock.calls[0]?.[0].data.status).toBe(toi);
      });
    }
    for (const [ten, bai] of NGUON_HONG) {
      it(`${hanhDong}: bài VIDEO ${ten} ⇒ CHẶN, không ghi version`, async () => {
        dungDanBai(bai);
        const { res } = await di(hanhDong, tu);
        expect(res.ok).toBe(false);
        if (res.ok) return;
        expect(res.error.code).toBe("CAN_DAN_BAI_HOP_LE");
        expect(h.capNhatBan).not.toHaveBeenCalled();
        expect(h.capNhatKhoa).not.toHaveBeenCalled();
      });
    }
  }

  describe("[C10-BO-ACT] cổng phụ đề ĐÃ BỎ (Owner 13/12/2026): khoá BẮT BUỘC / chưa gắn chương trình, video thiếu phụ đề vẫn QUA cả ba bước", () => {
    const CA: [string, Bai][] = [
      ["MP4 có nguồn + có phụ đề (captionKey)", { videoKey: "elearning/master/bv/a.mp4", captionKey: "elearning/caption/bv/vi.vtt", durationSec: 19 }],
      ["MP4 có nguồn, THIẾU phụ đề", { videoKey: "elearning/master/bv/a.mp4", durationSec: 19 }],
      ["YouTube + người soạn xác nhận phụ đề", { youtubeId: "dQw4w9WgXcQ", youtubePhuDe: true, durationSec: 19 }],
      ["YouTube, CHƯA xác nhận phụ đề", { youtubeId: "dQw4w9WgXcQ", youtubePhuDe: false, durationSec: 19 }],
    ];
    for (const [hanhDong, tu, toi] of BA_BUOC) {
      for (const natureTag of ["MANDATORY", "MANDATORY_COMPLIANCE"] as const) {
        for (const [ten, bai] of CA) {
          it(`${hanhDong} · ${natureTag}: ${ten} ⇒ QUA, version sang ${toi}`, async () => {
            datChuongTrinh(natureTag);
            dungDanBai(bai);
            const { res } = await di(hanhDong, tu);
            expect(res.ok).toBe(true);
            expect(h.capNhatBan.mock.calls[0]?.[0].data.status).toBe(toi);
          });
        }
      }
      it(`${hanhDong} · khoá CHƯA gắn chương trình, video thiếu phụ đề ⇒ QUA`, async () => {
        h.khoa = { id: "c1", code: "K.001", title: "Khoá A", status: "DRAFT", programId: null, program: null };
        dungDanBai({ videoKey: "elearning/master/bv/a.mp4", durationSec: 19 });
        const { res } = await di(hanhDong, tu);
        expect(res.ok).toBe(true);
      });
    }
  });

  it("khoá TRỘN: một bài ĐỌC hợp lệ không che được một bài VIDEO thiếu nguồn", async () => {
    h.modules = [
      {
        id: "m1",
        title: "Chương 1",
        lessons: [
          { id: "b1", title: "Bài đọc", kind: "READ", contentMd: "Nội dung" },
          { id: "bv", title: "Bài video", kind: "VIDEO", contentMd: null, durationSec: 19 },
        ],
      },
    ];
    h.links = [
      { lessonId: "b1", required: true },
      { lessonId: "bv", required: true },
    ];
    const { res } = await di("GUI_DUYET", "DRAFT");
    expect(res.ok).toBe(false);
    expect(h.capNhatBan).not.toHaveBeenCalled();
  });

  it("ĐỐI CHỨNG: TRA_LAI không đòi nguồn video (bị chặn ở đây là chặn nhầm đường lùi)", async () => {
    // Trả lại về nháp là đường để người soạn SỬA bài thiếu nguồn — gác cổng ở đó là tự khoá lối ra.
    dungDanBai({ durationSec: 19 });
    const { res } = await di("TRA_LAI", "PENDING_REVIEW");
    expect(res.ok).toBe(true);
    expect(h.capNhatBan.mock.calls[0]?.[0].data.status).toBe("DRAFT");
  });
});

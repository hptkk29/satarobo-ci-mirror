// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("../_curriculum-actions", () => ({ cancelSessionAction: vi.fn(), adjustSessionAction: vi.fn(), nghiBuoiLuiLichAction: vi.fn(), moLaiBuoiAction: vi.fn() }));
vi.mock("../session/_components/complete-session", () => ({ CompleteSession: () => null }));
vi.mock("../session/_components/give-homework", () => ({ GiveHomework: () => null }));

import { ClassSessionsManage, type SessionRow } from "./class-sessions-manage";

afterEach(cleanup);
const ve = (s: Partial<SessionRow>) =>
  render(
    <ClassSessionsManage
      sessions={[{ id: "s", date: "2026-12-27T01:30:00.000Z", topic: null, status: "COMPLETED", seq: 4, soLoTrinh: 4, attendanceCount: 1, coMatCount: 0, feedbackCount: 0, ...s }]}
      teachers={[]} rooms={[]} canEdit laQuanTriToiCao={false}
    />,
  );
const nut = (ten: RegExp) => screen.queryByRole("button", { name: ten });

describe("màn quản lý buổi: buổi không bé nào đến", () => {
  it("[KAD-UI-01] đã chốt + toàn vắng ⇒ có nút Nghỉ & lùi lịch, nói rõ bé không phải bù; không có nút Điều chỉnh (server luôn từ chối)", () => {
    ve({});
    expect(nut(/Điều chỉnh/)).toBeNull();
    fireEvent.click(nut(/Nghỉ & lùi lịch/)!);
    expect(screen.getByText(/không phải học bù buổi này nữa/)).toBeTruthy();
  });
  it("[KAD-UI-02] có một bé đến ⇒ không có nút Nghỉ & lùi lịch; buổi chưa chốt vẫn có Điều chỉnh", () => {
    ve({ coMatCount: 1 });
    expect(nut(/Nghỉ & lùi lịch/)).toBeNull();
    cleanup();
    ve({ status: "SCHEDULED" });
    expect(nut(/Điều chỉnh/)).toBeTruthy();
  });
});

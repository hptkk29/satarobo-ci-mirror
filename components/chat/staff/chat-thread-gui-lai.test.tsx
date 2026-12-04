// @vitest-environment jsdom
// [CTV-WEB] MOBILE-15 — màn chat NHÂN VIÊN khi MẤT PHẢN HỒI lúc gửi (Server Action NÉM, không trả `ok:false`).
//   01 tin không được kẹt «Đang gửi…»: hiện nút gửi lại, giữ nguyên chữ; gửi lại dùng ĐÚNG khoá + ĐÚNG nội dung cũ
//   02 máy chủ thật ra ĐÃ lưu và bản server về qua kênh realtime ⇒ không được mời «gửi lại» một tin đã gửi
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";

const h = vi.hoisted(() => ({
  gui: vi.fn(),
  toastError: vi.fn(),
  nhan: null as null | ((m: unknown) => void),
}));

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn(), replace: vi.fn() }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: h.toastError, info: vi.fn() } }));
vi.mock("@/lib/chat/_actions", () => ({
  sendChatMessageAction: h.gui,
  fetchMessagesSinceAction: vi.fn(),
  getMessagesPageAction: vi.fn(),
  markConversationReadAction: vi.fn(),
  recallOwnMessageAction: vi.fn(),
}));
// Kênh realtime giả: GIỮ NGUYÊN phép hợp nhất/khử trùng thật của `chat-store`, chỉ bỏ phần kết nối.
vi.mock("@/components/chat/use-chat-channel", async () => {
  const { useCallback, useState } = await import("react");
  const { mergeMessages } = await import("@/components/chat/chat-store");
  return {
    useChatChannel: () => {
      const [messages, set] = useState<ReturnType<typeof mergeMessages>>([]);
      const mergeLocal = useCallback((m: Parameters<typeof mergeMessages>[1]) => set((cu) => mergeMessages(cu, m)), []);
      h.nhan = mergeLocal as (m: unknown) => void;
      return { messages, lockedByAdmin: null, status: "connected", error: null, mergeLocal };
    },
  };
});
vi.mock("@/components/chat/attachments/use-attachment-uploads", () => ({
  useAttachmentUploads: () => ({ uploads: [], addFiles: vi.fn(), cancel: vi.fn(), busy: false, readyCount: 0, takeReady: () => ({ payloads: [], previewUrls: [] }), discardAll: vi.fn() }),
}));
vi.mock("@/components/chat/attachments/use-message-attachments", () => ({ useMessageAttachments: () => ({ attachmentsOf: () => [], setLocalAttachments: vi.fn() }) }));
vi.mock("@/components/chat/attachments/attachment-gallery", () => ({ ChatAttachmentGallery: () => null }));
vi.mock("@/components/chat/attachments/attachment-picker", () => ({ AttachmentPickerButton: () => null, PendingUploadStrip: () => null }));
vi.mock("./add-members-sheet", () => ({ AddMemberButton: () => null }));
vi.mock("./announcement-composer", () => ({ AnnouncementComposer: () => null }));
vi.mock("./delete-message-dialog", () => ({ DeleteMessageDialog: () => null }));

import { ChatThread } from "./chat-thread";

const NUT_GUI_LAI = /Chưa gửi được — gửi lại/;

function dung() {
  render(
    <ChatThread
      conversationId="11111111-1111-4111-8111-111111111111"
      currentUserId="gv-1"
      title="Lớp thử"
      subtitle="Nhóm lớp"
      initialMessages={[]}
      initialAttachments={[]}
      initialHasMore={false}
      initialCursor={null}
      members={[]}
      capabilities={{ canSend: true, canAnnounce: false, canModerate: false, canManageMembers: false }}
      pinnedAnnouncement={null}
      disabledReason={null}
      initialLocked={false}
      announcementsHref="/a"
      membersHref="/m"
      backHref="/b"
    />,
  );
  fireEvent.change(screen.getByLabelText("Nội dung tin nhắn"), { target: { value: "Cô nhắc lịch học" } });
  fireEvent.click(screen.getByRole("button", { name: "Gửi tin nhắn" }));
}

const banServer = (clientMsgId: string) => ({ id: "m-server", conversationId: "11111111-1111-4111-8111-111111111111", senderId: "gv-1", kind: "CHAT", body: "Cô nhắc lịch học", replyToId: null, clientMsgId, createdAt: new Date(), attachments: [] });

beforeEach(() => {
  vi.clearAllMocks();
  Element.prototype.scrollIntoView = vi.fn();
});

describe("[CTV-WEB] chat nhân viên — mất phản hồi khi gửi", () => {
  it("[CTV-WEB-01] action NÉM ⇒ hiện «gửi lại», giữ chữ; gửi lại đúng khoá + nội dung cũ rồi hết nút", async () => {
    h.gui.mockRejectedValueOnce(new Error("Failed to fetch"));
    dung();
    const nut = await screen.findByRole("button", { name: NUT_GUI_LAI });
    expect(screen.getByText("Cô nhắc lịch học")).toBeTruthy();
    expect(screen.queryByText(/Đang gửi/)).toBeNull();
    expect(h.toastError).toHaveBeenCalledTimes(1);
    const lan1 = h.gui.mock.calls[0]![0] as { clientMsgId: string; body: string };
    h.gui.mockResolvedValueOnce({ ok: true, data: banServer(lan1.clientMsgId) });
    fireEvent.click(nut);
    await waitFor(() => expect(h.gui).toHaveBeenCalledTimes(2));
    expect(h.gui.mock.calls[1]![0]).toEqual(lan1);
    await waitFor(() => expect(screen.queryByRole("button", { name: NUT_GUI_LAI })).toBeNull());
    expect(screen.getAllByText("Cô nhắc lịch học")).toHaveLength(1);
  });

  it("[CTV-WEB-02] bản server đã về qua kênh (tin ĐÃ lưu) ⇒ không còn mời gửi lại", async () => {
    h.gui.mockRejectedValueOnce(new Error("timeout"));
    dung();
    await screen.findByRole("button", { name: NUT_GUI_LAI });
    const { clientMsgId } = h.gui.mock.calls[0]![0] as { clientMsgId: string };
    act(() => h.nhan!(banServer(clientMsgId)));
    expect(screen.queryByRole("button", { name: NUT_GUI_LAI })).toBeNull();
    expect(screen.getAllByText("Cô nhắc lịch học")).toHaveLength(1);
  });
});

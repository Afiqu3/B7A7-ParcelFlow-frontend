import apiClient from "@/lib/apiClient";
import type { ApiResponse } from "@/types";

export type AIChatMessage = {
  role: "user" | "assistant";
  content: string;
};

export type AIChatReply = {
  reply: string;
};

export type DashboardReport = {
  report: string;
};

export const sendChatMessage = (messages: AIChatMessage[]) =>
  apiClient<ApiResponse<AIChatReply>>("/ai/chat", {
    method: "POST",
    body: { messages },
  });

export const generateDashboardReport = () =>
  apiClient<ApiResponse<DashboardReport>>("/ai/dashboard-report", {
    method: "POST",
  });

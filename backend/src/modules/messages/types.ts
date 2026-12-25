export interface MessageDraft {
  body: string;
  to?: string;
  recipientName?: string;
}
export interface GivenDraft {
  to?: unknown;
  recipientName?: unknown;
  body?: unknown;
}
export interface EditedMessage {
  to?: string;
  chat_id?: string;
  body?: string;
}

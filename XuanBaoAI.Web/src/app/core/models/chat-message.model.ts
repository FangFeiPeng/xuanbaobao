export type ChatMessageStatus =
  | 'Pending'
  | 'Completed'
  | 'Failed'
  | 'Cancelled';

export interface ChatMessage {
  id?: number;

  role: 'user' | 'assistant';

  content: string;

  status?: ChatMessageStatus;

  createdAt?: string;
}
import { ChatMessage } from './chat-message.model';

export interface ChatSession {
  id: string;
  title: string;
  provider: string;
  model: string;
  createdAt?: string;
  updatedAt?: string;
  messages: ChatMessage[];
  loaded?: boolean;
}
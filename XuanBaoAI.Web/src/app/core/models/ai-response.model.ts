import { AIProvider } from './ai-provider.model';

export interface ModelResponse {
  defaultProvider: string;
  providers: AIProvider[];
}

export interface ChatResponse {
  success: boolean;
  provider: string;
  model: string;
  answer: string;
}

export interface CreateSessionResponse {
  success: boolean;
  sessionId: string;
}

export interface OperationResponse {
  success: boolean;
}
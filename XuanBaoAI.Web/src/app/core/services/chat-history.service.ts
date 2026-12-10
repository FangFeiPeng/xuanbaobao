import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { ChatMessage, ChatMessageStatus } from '../models/chat-message.model';
import { ChatSession } from '../models/chat-session.model';

import {
  CreateSessionResponse,
  OperationResponse
} from '../models/ai-response.model';

@Injectable({
  providedIn: 'root'
})
export class ChatHistoryService {

  private readonly apiUrl =
    'https://localhost:7081/api/history';

  constructor(private http: HttpClient) { }

  getSessions(): Observable<ChatSession[]> {
    return this.http.get<ChatSession[]>(
      `${this.apiUrl}/sessions`
    );
  }

  createSession(
    title: string,
    provider: string,
    model: string
  ): Observable<CreateSessionResponse> {

    return this.http.post<CreateSessionResponse>(
      `${this.apiUrl}/sessions`,
      {
        title,
        provider,
        model
      }
    );
  }

  getMessages(
    sessionId: string
  ): Observable<ChatMessage[]> {

    return this.http.get<ChatMessage[]>(
      `${this.apiUrl}/sessions/${encodeURIComponent(sessionId)}/messages`
    );
  }

  saveMessage(
    sessionId: string,
    message: ChatMessage
  ): Observable<{
    success: boolean;
    messageId: number;
  }> {

    return this.http.post<{
      success: boolean;
      messageId: number;
    }>(
      `${this.apiUrl}/sessions/${encodeURIComponent(sessionId)}/messages`,
      message
    );
  }

  deleteSession(
    sessionId: string
  ): Observable<OperationResponse> {

    return this.http.delete<OperationResponse>(
      `${this.apiUrl}/sessions/${encodeURIComponent(sessionId)}`
    );
  }

  updateSessionTitle(
    sessionId: string,
    title: string
  ): Observable<{ success: boolean; title: string }> {

    return this.http.put<
      { success: boolean; title: string }
    >(
      `${this.apiUrl}/sessions/${encodeURIComponent(sessionId)}/title`,
      { title }
    );
  }
  updateMessageStatus(
    sessionId: string,
    messageId: number,
    status: ChatMessageStatus
  ): Observable<{
    success: boolean;
    messageId: number;
    status: string;
  }> {

    return this.http.put<{
      success: boolean;
      messageId: number;
      status: string;
    }>(
      `${this.apiUrl}/sessions/${encodeURIComponent(sessionId)}/messages/${messageId}/status`,
      { status }
    );
  }
}
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { ChatMessage } from '../models/chat-message.model';
import { ChatResponse } from '../models/ai-response.model';

@Injectable({
  providedIn: 'root'
})
export class AiApiService {

  private readonly apiUrl =
    'https://localhost:7081/api';

  constructor(private http: HttpClient) {}

  sendMessage(
    provider: string,
    model: string,
    messages: ChatMessage[]
  ): Observable<ChatResponse> {

    return this.http.post<ChatResponse>(
      `${this.apiUrl}/Chat`,
      {
        provider,
        model,
        messages
      }
    );
  }
}
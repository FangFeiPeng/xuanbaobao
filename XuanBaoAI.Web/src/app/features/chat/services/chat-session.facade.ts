import { Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { ChatSession } from '../../../core/models/chat-session.model';
import { ChatHistoryService } from '../../../core/services/chat-history.service';

@Injectable({
  providedIn: 'root'
})
export class ChatSessionFacade {

  sessions: ChatSession[] = [];

  currentSessionId = '';

  constructor(
    private historyService: ChatHistoryService
  ) {}

  get currentSession(): ChatSession | undefined {
    return this.sessions.find(
      session => session.id === this.currentSessionId
    );
  }

  async loadSessions(): Promise<void> {

    const result = await firstValueFrom(
      this.historyService.getSessions()
    );

    this.sessions = result.map(session => ({
      ...session,
      messages: [],
      loaded: false
    }));

    if (this.sessions.length > 0) {
      await this.selectSession(this.sessions[0].id);
    } else {
      this.currentSessionId = '';
    }
  }

  async createSession(
    provider: string,
    model: string,
    title = '新对话'
  ): Promise<ChatSession> {

    const result = await firstValueFrom(
      this.historyService.createSession(
        title,
        provider,
        model
      )
    );

    const session: ChatSession = {
      id: result.sessionId,
      title,
      provider,
      model,
      messages: [],
      loaded: true
    };

    this.sessions.unshift(session);

    this.currentSessionId = session.id;

    return session;
  }

  async selectSession(
    id: string
  ): Promise<ChatSession | undefined> {

    const session = this.sessions.find(
      item => item.id === id
    );

    if (!session) {
      return undefined;
    }

    if (!session.loaded) {

      const messages = await firstValueFrom(
        this.historyService.getMessages(id)
      );

      session.messages = messages;
      session.loaded = true;
    }

    this.currentSessionId = id;

    return session;
  }

  async deleteSession(
    id: string
  ): Promise<ChatSession | undefined> {

    await firstValueFrom(
      this.historyService.deleteSession(id)
    );

    this.sessions = this.sessions.filter(
      session => session.id !== id
    );

    if (this.currentSessionId === id) {

      this.currentSessionId = '';

      if (this.sessions.length > 0) {
        return await this.selectSession(
          this.sessions[0].id
        );
      }
    }

    return this.currentSession;
  }

  moveToFront(id: string): void {

    const session = this.sessions.find(
      item => item.id === id
    );

    if (!session) {
      return;
    }

    this.sessions = [
      session,
      ...this.sessions.filter(item => item.id !== id)
    ];
  }
}
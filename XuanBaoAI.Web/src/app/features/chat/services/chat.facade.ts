import { Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { ChatService } from '../../../services/chat.service';
import { ChatHistoryService } from '../../../core/services/chat-history.service';
import { ChatMessage } from '../../../core/models/chat-message.model';
import { ChatSession } from '../../../core/models/chat-session.model';
import { ChatSessionFacade } from './chat-session.facade';
export type ChatSendResult =
    | 'completed'
    | 'cancelled'
    | 'failed';
@Injectable({
    providedIn: 'root'
})
export class ChatFacade {

    loading = false;
    streaming = false;
    errorMessage = '';

    private streamController?: AbortController;

    constructor(
        private chatService: ChatService,
        private historyService: ChatHistoryService,
        private sessionFacade: ChatSessionFacade
    ) { }

    async sendMessage(
        text: string,
        provider: string,
        model: string,
        requestText?: string
    ): Promise<ChatSendResult> {

        text = text.trim();

        if (!text || this.loading || !provider || !model) {
            return 'failed';
        }


        this.loading = true;
        this.streaming = true;
        this.errorMessage = '';

        const controller = new AbortController();
        this.streamController = controller;

        let session = this.sessionFacade.currentSession;
        let assistantMessage: ChatMessage | undefined;
        let userSaved = false;
        let assistantSaved = false;

        try {

            if (!session) {
                session = await this.sessionFacade.createSession(
                    provider,
                    model,
                    text.slice(0, 20)
                );
            }

            const currentSession = session;
            const sessionId = currentSession.id;

            const userMessage: ChatMessage = {
                role: 'user',
                content: text
            };

            await firstValueFrom(
                this.historyService.saveMessage(
                    sessionId,
                    userMessage
                )
            );

            userSaved = true;
            currentSession.messages.push(userMessage);

            if (currentSession.title === '新对话') {
                const newTitle = text.slice(0, 20);

                try {
                    await firstValueFrom(
                        this.historyService.updateSessionTitle(
                            sessionId,
                            newTitle
                        )
                    );

                    currentSession.title = newTitle;
                } catch (error) {
                    console.error('Update title failed', error);
                }
            }

            this.sessionFacade.moveToFront(sessionId);

            const requestMessages: ChatMessage[] = [
                ...currentSession.messages
            ];

            if (requestText) {
                const lastIndex = requestMessages.length - 1;

                requestMessages[lastIndex] = {
                    role: 'user',
                    content: requestText
                };
            }

            assistantMessage = {
                role: 'assistant',
                content: ''
            };

            currentSession.messages.push(assistantMessage);

            const currentAssistant = assistantMessage;

            await this.chatService.streamMessage(
                currentSession.provider,
                currentSession.model,
                requestMessages,
                chunk => {
                    currentAssistant.content += chunk;
                },
                controller.signal
            );

            if (currentAssistant.content.trim()) {
                await firstValueFrom(
                    this.historyService.saveMessage(
                        sessionId,
                        currentAssistant
                    )
                );

                assistantSaved = true;
            } else {
                currentSession.messages =
                    currentSession.messages.filter(
                        message => message !== currentAssistant
                    );
            }

        } catch (error: any) {

            const cancelled =
                controller.signal.aborted ||
                error?.name === 'AbortError';

            this.errorMessage = cancelled
                ? '已停止生成'
                : error?.message ?? 'AI 回答失败';

            if (session && assistantMessage) {

                if (assistantMessage.content.trim()) {

                    if (!assistantSaved) {
                        try {
                            await firstValueFrom(
                                this.historyService.saveMessage(
                                    session.id,
                                    assistantMessage
                                )
                            );

                            assistantSaved = true;

                        } catch (saveError) {
                            console.error('Save answer failed', saveError);
                            this.errorMessage += '，回答未能保存';
                        }
                    }

                } else {
                    session.messages = session.messages.filter(
                        message => message !== assistantMessage
                    );
                }
            }

            if (!userSaved) {
                this.errorMessage += '，用户消息未保存';
            }
            return cancelled ? 'cancelled' : 'failed';

        } finally {
            this.loading = false;
            this.streaming = false;
            this.streamController = undefined;
        }
        return 'completed';
    }

    stopGeneration(): void {
        this.streamController?.abort();
    }
}
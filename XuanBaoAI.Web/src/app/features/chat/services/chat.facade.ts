import { Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { ChatService } from '../../../services/chat.service';
import { ChatHistoryService } from '../../../core/services/chat-history.service';
import { ChatMessage, ChatMessageStatus } from '../../../core/models/chat-message.model';
import { ChatSession } from '../../../core/models/chat-session.model';
import { ChatSessionFacade } from './chat-session.facade';
import { PetTtsService } from '../../pet/services/pet-tts.service';
import { PetChatBridgeService } from '../../pet/services/pet-chat-bridge.service';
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
        private sessionFacade: ChatSessionFacade,
        private tts: PetTtsService,
        private petChat: PetChatBridgeService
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
        this.tts.stop();
        this.petChat.start();
        this.streaming = true;
        this.errorMessage = '';

        const controller = new AbortController();
        this.streamController = controller;

        let session = this.sessionFacade.currentSession;
        let assistantMessage: ChatMessage | undefined;


        let userMessage: ChatMessage | undefined;
        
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

            userMessage = {
                role: 'user',
                content: text,
                status: 'Pending'
            };

            const savedUser = await firstValueFrom(
                this.historyService.saveMessage(
                    sessionId,
                    userMessage
                )
            );

            userMessage.id = savedUser.messageId;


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
                content: '',
                status: 'Pending'
            };

            currentSession.messages.push(assistantMessage);

            const currentAssistant = assistantMessage;

            await this.chatService.streamMessage(
                currentSession.provider,
                currentSession.model,
                requestMessages,
                chunk => {
                    currentAssistant.content += chunk;
                    this.petChat.onChunk(chunk);
                },
                controller.signal
            );
            
            currentAssistant.status = 'Completed';
            
            if (currentAssistant.content.trim()) {

                const savedAssistant = await firstValueFrom(
                    this.historyService.saveMessage(
                        session.id,
                        assistantMessage
                    )
                );

                assistantMessage.id = savedAssistant.messageId;



                if (userMessage.id !== undefined) {
                    await firstValueFrom(
                        this.historyService.updateMessageStatus(
                            sessionId,
                            userMessage.id,
                            'Completed'
                        )
                    );

                    userMessage.status = 'Completed';
                }

            } else {
                currentSession.messages =
                    currentSession.messages.filter(
                        message => message !== currentAssistant
                    );
            }

            this.petChat.finish('completed');
            this.tts.speak(currentAssistant.content);
            return 'completed';

        } catch (error: any) {

            const cancelled =
                controller.signal.aborted ||
                error?.name === 'AbortError';
            const finalStatus: ChatMessageStatus =
                cancelled ? 'Cancelled' : 'Failed';

            this.errorMessage = cancelled
                ? '已停止生成'
                : error?.message ?? 'AI 回答失败';

            if (session && assistantMessage) {
                assistantMessage.status = finalStatus;

                
                if (assistantMessage.content.trim() && !assistantMessage.id) {
                    try {
                        const savedAssistant = await firstValueFrom(
                            this.historyService.saveMessage(
                                session.id,
                                assistantMessage
                            )
                        );
                        
                        assistantMessage.id = savedAssistant.messageId;

                        if (userMessage && userMessage.id !== undefined) {
                            try {
                                await firstValueFrom(
                                    this.historyService.updateMessageStatus(
                                        session.id,
                                        userMessage.id,
                                        finalStatus
                                    )
                                );
                                userMessage.status = finalStatus;
                            } catch (updateError) {
                                console.error('Update user message status failed', updateError);
                            }
                        }

                    } catch (saveError) {
                        console.error('Save answer failed', saveError);
                        this.errorMessage += '，回答未能保存';
                    }


                } else if (!assistantMessage.content.trim()) {
                    session.messages = session.messages.filter(
                        message => message !== assistantMessage
                    );
                }
            }


            if (userMessage && !userMessage.id && session) {
                session.messages = session.messages.filter(
                    message => message !== userMessage
                );
                this.errorMessage += '，用户消息未保存';
            }
            
            this.petChat.finish(cancelled ? 'cancelled' : 'failed');
            return cancelled ? 'cancelled' : 'failed';

        } finally {
            this.loading = false;
            this.streaming = false;
            this.streamController = undefined;
        }

    }

    async retryLastResponse(): Promise<ChatSendResult> {

        if (this.loading) {
            return 'failed';
        }

        const session = this.sessionFacade.currentSession;

        if (!session || session.messages.length === 0) {
            this.errorMessage = '没有可以重新生成的消息';
            return 'failed';
        }

        const lastMessage =
            session.messages[session.messages.length - 1];

        if (lastMessage.role !== 'user') {
            this.errorMessage = '当前会话没有等待回答的问题';
            return 'failed';
        }

        this.loading = true;
        this.tts.stop();
        this.petChat.start();
        this.streaming = true;
        this.errorMessage = '';

        const controller = new AbortController();
        this.streamController = controller;

        const assistantMessage: ChatMessage = {
            role: 'assistant',

            content: '',
            status: 'Pending'
        };

        const requestMessages = [...session.messages];

        session.messages.push(assistantMessage);



        try {

            await this.chatService.streamMessage(
                session.provider,
                session.model,
                requestMessages,
                chunk => {
                    assistantMessage.content += chunk;
                    this.petChat.onChunk(chunk);
                },
                controller.signal
            );

            assistantMessage.status = 'Completed';

            if (!assistantMessage.content.trim()) {
                throw new Error('AI 没有返回回答内容');
            }

            const savedAssistant = await firstValueFrom(
                this.historyService.saveMessage(
                    session.id,
                    assistantMessage
                )
            );


            assistantMessage.id = savedAssistant.messageId;

            if (lastMessage.id !== undefined) {
                await firstValueFrom(
                    this.historyService.updateMessageStatus(
                        session.id,
                        lastMessage.id,
                        'Completed'
                    )
                );
                lastMessage.status = 'Completed';
            }

            this.petChat.finish('completed');
            this.tts.speak(assistantMessage.content);
            return 'completed';

        } catch (error: any) {

            const cancelled =
                controller.signal.aborted ||
                error?.name === 'AbortError';

            const finalStatus: ChatMessageStatus =
                cancelled ? 'Cancelled' : 'Failed';

            assistantMessage.status = finalStatus;

            this.errorMessage = cancelled
                ? '已停止生成'
                : error?.message ?? '重新生成失败';

            if (assistantMessage.content.trim()) {

                try {

                    const savedAssistant = await firstValueFrom(
                        this.historyService.saveMessage(
                            session.id,
                            assistantMessage
                        )
                    );


                    assistantMessage.id = savedAssistant.messageId;

                    if (lastMessage.id !== undefined) {
                        try {
                            await firstValueFrom(
                                this.historyService.updateMessageStatus(
                                    session.id,
                                    lastMessage.id,
                                    finalStatus
                                )
                            );
                            lastMessage.status = finalStatus;
                        } catch (updateError) {
                            console.error('Update user message status failed', updateError);
                        }
                    }

                } catch (saveError) {
                    console.error('Save retry response failed', saveError);
                    this.errorMessage += '，部分回答未保存';
                    
                    session.messages = session.messages.filter(
                        message => message !== assistantMessage
                    );
                }

            } else {
                session.messages = session.messages.filter(
                    message => message !== assistantMessage
                );
            }

            this.petChat.finish(cancelled ? 'cancelled' : 'failed');
            return cancelled ? 'cancelled' : 'failed';

        } finally {
            this.loading = false;
            this.streaming = false;
            this.streamController = undefined;
        }
    }

    stopGeneration(): void {
        this.tts.stop();
        this.streamController?.abort();
    }
}
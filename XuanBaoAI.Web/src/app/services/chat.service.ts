import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface ChatMessage {
    role: 'user' | 'assistant';
    content: string;
}

export interface AIProvider {
    id: string;
    name: string;
    defaultModel: string;
    models: string[];
}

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

@Injectable({
    providedIn: 'root'
})
export class ChatService {

    private readonly apiUrl =
        'https://localhost:7081/api';

    constructor(private http: HttpClient) { }

    // 获取模型列表
    getModels(): Observable<ModelResponse> {
        return this.http.get<ModelResponse>(
            `${this.apiUrl}/Model`
        );
    }

    // 发送消息给 AI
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

    // 获取历史会话
    getSessions(): Observable<ChatSession[]> {
        return this.http.get<ChatSession[]>(
            `${this.apiUrl}/history/sessions`
        );
    }

    // 创建会话
    createSession(
        title: string,
        provider: string,
        model: string
    ): Observable<{ success: boolean; sessionId: string }> {
        return this.http.post<
            { success: boolean; sessionId: string }
        >(
            `${this.apiUrl}/history/sessions`,
            { title, provider, model }
        );
    }

    // 获取会话消息
    getMessages(sessionId: string): Observable<ChatMessage[]> {
        return this.http.get<ChatMessage[]>(
            `${this.apiUrl}/history/sessions/${encodeURIComponent(sessionId)}/messages`
        );
    }

    // 保存消息
    saveMessage(
        sessionId: string,
        message: ChatMessage
    ): Observable<{ success: boolean }> {
        return this.http.post<{ success: boolean }>(
            `${this.apiUrl}/history/sessions/${encodeURIComponent(sessionId)}/messages`,
            message
        );
    }
    updateSessionTitle(
        sessionId: string,
        title: string
    ): Observable<{ success: boolean; title: string }> {

        return this.http.put<
            { success: boolean; title: string }
        >(
            `${this.apiUrl}/history/sessions/${encodeURIComponent(sessionId)}/title`,
            { title }
        );
    }
    // 删除会话
    deleteSession(
        sessionId: string
    ): Observable<{ success: boolean }> {
        return this.http.delete<{ success: boolean }>(
            `${this.apiUrl}/history/sessions/${encodeURIComponent(sessionId)}`
        );
    }
    async streamMessage(
        provider: string,
        model: string,
        messages: ChatMessage[],
        onChunk: (text: string) => void,
        signal?: AbortSignal
    ): Promise<void> {

        const response = await fetch(
            `${this.apiUrl}/chat/stream`,
            {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'text/event-stream'
                },
                body: JSON.stringify({
                    provider,
                    model,
                    messages
                }),
                signal
            }
        );

        if (!response.ok) {
            throw new Error(
                `流式请求失败，HTTP ${response.status}`
            );
        }

        if (!response.body) {
            throw new Error('浏览器不支持读取流式响应');
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();

        let buffer = '';
        let completed = false;

        const processEvent = (eventText: string): void => {
            const data = eventText
                .split('\n')
                .map(line => line.trimEnd())
                .filter(line => line.startsWith('data:'))
                .map(line => line.slice(5).trimStart())
                .join('\n');

            if (!data) return;

            if (data === '[DONE]') {
                completed = true;
                return;
            }

            let payload: any;

            try {
                payload = JSON.parse(data);
            } catch {
                throw new Error('AI 返回了无法解析的流式数据');
            }

            if (payload.error) {
                throw new Error(
                    payload.error.message ?? 'AI 流式服务发生错误'
                );
            }

            const text = payload.choices?.[0]?.delta?.content;

            // reasoning_content 不显示
            if (typeof text === 'string' && text.length > 0) {
                onChunk(text);
            }
        };

        try {
            while (true) {
                const result = await reader.read();

                if (result.done) break;

                buffer += decoder.decode(
                    result.value,
                    { stream: true }
                );

                // 兼容 CRLF 与 LF
                buffer = buffer.replace(/\r\n/g, '\n');

                let separatorIndex: number;

                while ((separatorIndex = buffer.indexOf('\n\n')) !== -1) {
                    const eventText = buffer.slice(0, separatorIndex);

                    buffer = buffer.slice(separatorIndex + 2);

                    processEvent(eventText);

                    if (completed) break;
                }

                if (completed) break;
            }

            if (!completed) {
                buffer += decoder.decode();

                if (buffer.trim()) {
                    processEvent(buffer);
                }
            }

            if (!completed) {
                throw new Error('流式连接提前结束，未收到完成标记');
            }

        } finally {
            await reader.cancel().catch(() => { });
            reader.releaseLock();
        }
    }
}
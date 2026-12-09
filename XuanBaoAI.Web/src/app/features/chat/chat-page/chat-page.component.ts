import {
  Component,
  OnInit
} from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  ChatService,
  ChatMessage,
  ChatSession,
  AIProvider
} from '../../../services/chat.service';
import { ChatSessionFacade } from '../services/chat-session.facade';
import { UploadedFile } from '../../../core/models/uploaded-file.model';
import { FileAnalysisService } from '../../../core/services/file-analysis.service';
@Component({
  selector: 'app-chat-page',
  templateUrl: './chat-page.component.html',
  styleUrls: ['./chat-page.component.scss']
})
export class ChatPageComponent implements OnInit {

  private streamController?: AbortController;
  streaming = false;
  title = 'XuanBaoAI';
  providers: AIProvider[] = [];
  selectedProvider = '';
  selectedModel = '';
  pendingFileAnalysis = false;

  inputMessage = '';
  loading = false;
  errorMessage = '';
  get sessions(): ChatSession[] {
    return this.sessionFacade.sessions;
  }

  set sessions(value: ChatSession[]) {
    this.sessionFacade.sessions = value;
  }

  get currentSessionId(): string {
    return this.sessionFacade.currentSessionId;
  }

  set currentSessionId(value: string) {
    this.sessionFacade.currentSessionId = value;
  }
  constructor(
    private chatService: ChatService,
    private fileAnalysisService: FileAnalysisService,
    public sessionFacade: ChatSessionFacade
  ) { }

  async ngOnInit(): Promise<void> {
    await this.loadModels();
    await this.loadSessions();
  }

  uploadedFile: UploadedFile | null = null;
  showFilePreview = false;

  async analyzeUploadedFile(question: string): Promise<void> {

    if (!this.uploadedFile || this.loading) {
      return;
    }

    const file = this.uploadedFile;

    const confirmed = window.confirm(
      `Send the content of "${file.fileName}" to the selected AI provider?`
    );

    if (!confirmed) {
      return;
    }

    const prompt = this.fileAnalysisService.buildPrompt(
      file,
      question
    );

    this.inputMessage = prompt;

    await this.sendMessage();

    this.uploadedFile = null;
    this.showFilePreview = false;
  }
  onFileUploaded(file: UploadedFile): void {
    this.uploadedFile = file;
    this.showFilePreview = false;
  }

  removeUploadedFile(): void {
    this.uploadedFile = null;
    this.showFilePreview = false;
  }

  toggleFilePreview(): void {
    this.showFilePreview = !this.showFilePreview;
  }

  formatFileSize(bytes: number): string {
    if (bytes < 1024) {
      return `${bytes} B`;
    }

    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  get currentSession(): ChatSession | undefined {
    return this.sessionFacade.currentSession;
  }
  /**
   * 停止生成过程的方法
   * 当流式传输正在进行时，可以调用此方法来中止生成过程
   */
  stopGeneration(): void {
    // 如果当前没有进行流式传输，则直接返回，不执行任何操作
    if (!this.streaming) return;

    // 如果存在流控制器，则调用其abort方法来中止流式传输
    this.streamController?.abort();
  }
  get messages(): ChatMessage[] {
    return this.currentSession?.messages ?? [];
  }

  get availableModels(): string[] {
    const provider = this.providers.find(
      p => p.id === this.selectedProvider
    );

    return provider?.models ?? [];
  }

  // 加载 AI 模型
  async loadModels(): Promise<void> {
    try {
      const response = await firstValueFrom(
        this.chatService.getModels()
      );

      this.providers = response.providers;

      const provider = this.providers.find(
        p => p.id === response.defaultProvider
      ) ?? this.providers[0];

      if (provider) {
        this.selectedProvider = provider.id;
        this.selectedModel = provider.defaultModel;
      }

    } catch {
      this.errorMessage = '获取 AI 模型列表失败';
    }
  }
  async loadSessions(): Promise<void> {

    try {
      await this.sessionFacade.loadSessions();

      const session = this.currentSession;

      if (session) {
        this.selectedProvider = session.provider;
        this.selectedModel = session.model;
      }

    } catch (error) {
      console.error('Load sessions failed', error);
      this.errorMessage = '加载历史会话失败';
    }
  }

  async createSession(): Promise<void> {

    if (this.loading ||
      !this.selectedProvider ||
      !this.selectedModel) {
      return;
    }

    this.loading = true;
    this.errorMessage = '';

    try {

      await this.sessionFacade.createSession(
        this.selectedProvider,
        this.selectedModel
      );

    } catch (error) {

      console.error('Create session failed', error);

      this.errorMessage = '创建会话失败';

    } finally {
      this.loading = false;
    }
  }
  async selectSession(id: string): Promise<void> {

    if (this.loading) {
      return;
    }

    this.loading = true;
    this.errorMessage = '';

    try {

      const session =
        await this.sessionFacade.selectSession(id);

      if (session) {
        this.selectedProvider = session.provider;
        this.selectedModel = session.model;
      }

    } catch (error) {

      console.error('Select session failed', error);

      this.errorMessage = '切换会话失败';

    } finally {
      this.loading = false;
    }
  }
  async deleteSession(id: string): Promise<void> {

    if (this.loading) {
      return;
    }

    if (!window.confirm('确定删除这个聊天会话吗？')) {
      return;
    }

    this.loading = true;
    this.errorMessage = '';

    try {

      const session =
        await this.sessionFacade.deleteSession(id);

      if (session) {
        this.selectedProvider = session.provider;
        this.selectedModel = session.model;
      }

    } catch (error) {

      console.error('Delete session failed', error);

      this.errorMessage = '删除会话失败';

    } finally {
      this.loading = false;
    }
  }
  // 切换 AI 服务商
  onProviderChange(): void {
    const provider = this.providers.find(
      p => p.id === this.selectedProvider
    );

    this.selectedModel = provider?.defaultModel ?? '';
  }

  onMessageSent(text: string): void {

    if (this.uploadedFile) {
      void this.analyzeUploadedFile(text);
      return;
    }

    this.inputMessage = text;
    void this.sendMessage();
  }
  changeProvider(providerId: string): void {
    this.selectedProvider = providerId;
    this.onProviderChange();
  }
  async sendMessage(): Promise<void> {

    const text = this.inputMessage.trim();

    if (!text ||
      this.loading ||
      !this.selectedProvider ||
      !this.selectedModel) {
      return;
    }

    this.loading = true;
    this.streaming = true;
    this.errorMessage = '';

    const controller = new AbortController();
    this.streamController = controller;

    let session = this.currentSession;

    let assistantMessage: ChatMessage | undefined;
    let userSaved = false;

    try {

      // 没有会话时自动创建
      if (!session) {

        session = await this.sessionFacade.createSession(
          this.selectedProvider,
          this.selectedModel,
          text.slice(0, 20)
        );
      }

      const currentId = session.id;

      const userMessage: ChatMessage = {
        role: 'user',
        content: text
      };

      // 保存用户消息
      await firstValueFrom(
        this.chatService.saveMessage(
          currentId,
          userMessage
        )
      );

      userSaved = true;

      session.messages.push(userMessage);

      this.inputMessage = '';

      // 自动更新新会话标题
      if (session.title === '新对话') {

        const newTitle = text.slice(0, 20);

        try {
          await firstValueFrom(
            this.chatService.updateSessionTitle(
              currentId,
              newTitle
            )
          );

          session.title = newTitle;

        } catch (error) {
          console.error('更新标题失败', error);
        }
      }

      // 将当前会话移到最前面
      this.sessionFacade.moveToFront(currentId);

      // 传给 AI 的消息不包含空回答
      const requestMessages = [...session.messages];

      // 创建一条空 AI 消息，用于逐步显示
      assistantMessage = {
        role: 'assistant',
        content: ''
      };

      session.messages.push(assistantMessage);

      const currentAssistant = assistantMessage;

      // 调用流式接口
      await this.chatService.streamMessage(
        session.provider,
        session.model,
        requestMessages,
        chunk => {
          currentAssistant.content += chunk;
        },
        controller.signal
      );

      // 完成后保存 AI 回答
      if (currentAssistant.content.trim()) {
        await firstValueFrom(
          this.chatService.saveMessage(
            currentId,
            currentAssistant
          )
        );
      } else {
        session.messages = session.messages.filter(
          m => m !== currentAssistant
        );
      }

    } catch (error: any) {

      const cancelled =
        controller.signal.aborted ||
        error?.name === 'AbortError';

      if (cancelled) {
        this.errorMessage = '已停止生成';
      } else {
        this.errorMessage =
          error?.message ??
          error?.error?.error ??
          'AI 流式回答失败';
      }

      // 保留已经生成的部分回答
      if (session && assistantMessage) {

        if (assistantMessage.content.trim()) {

          try {
            await firstValueFrom(
              this.chatService.saveMessage(
                session.id,
                assistantMessage
              )
            );
          } catch (saveError) {
            console.error('保存部分回答失败', saveError);
            this.errorMessage += '，部分回答未能保存';
          }

        } else {

          session.messages = session.messages.filter(
            m => m !== assistantMessage
          );
        }
      }

      // 如果请求失败前还没有保存用户消息，恢复输入
      if (!userSaved) {
        this.inputMessage = text;
      }

    } finally {

      this.loading = false;
      this.streaming = false;
      this.streamController = undefined;
    }
  }
  // Enter 发送，Shift+Enter 换行
  onInputKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Enter' &&
      !event.shiftKey &&
      !event.isComposing) {

      event.preventDefault();
      this.sendMessage();
    }
  }



}

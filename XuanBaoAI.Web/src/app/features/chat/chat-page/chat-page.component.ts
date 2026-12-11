import {
  Component,
  OnInit,
  ViewChild
} from '@angular/core';
import {
  ChatInputComponent
} from '../chat-input/chat-input.component';
import { firstValueFrom } from 'rxjs';

import { ChatService } from '../../../services/chat.service';
import { PetAvatarComponent } from '../../pet/components/pet-avatar/pet-avatar.component';
import { ChatMessage } from '../../../core/models/chat-message.model';
import { ChatSession } from '../../../core/models/chat-session.model';
import { AIProvider } from '../../../core/models/ai-provider.model';
import { UploadedFile } from '../../../core/models/uploaded-file.model';

import { ChatFacade, ChatSendResult } from '../services/chat.facade';
import { BrowserTtsService } from '../services/browser-tts.service';
import { ChatSessionFacade } from '../services/chat-session.facade';
import { FileAttachmentService } from '../services/file-attachment.service';

import { FileAnalysisService } from '../../../core/services/file-analysis.service';

@Component({
  selector: 'app-chat-page',
  templateUrl: './chat-page.component.html',
  styleUrls: ['./chat-page.component.scss']
})
export class ChatPageComponent implements OnInit {

  title = 'XuanBaoAI';

  providers: AIProvider[] = [];
  @ViewChild(ChatInputComponent)
  chatInput?: ChatInputComponent;
  selectedProvider = '';
  selectedModel = '';

  constructor(
    private chatService: ChatService,
    public tts: BrowserTtsService,
    public chatFacade: ChatFacade,
    public sessionFacade: ChatSessionFacade,
    public fileAttachmentService: FileAttachmentService,
    private fileAnalysisService: FileAnalysisService
  ) { }

  async ngOnInit(): Promise<void> {
    await this.loadModels();
    await this.loadSessions();
  }

  // State getters
  get canRetry(): boolean {
    if (this.loading) {
      return false;
    }

    const messages = this.currentSession?.messages;

    if (!messages || messages.length === 0) {
      return false;
    }

    const lastMessage = messages[messages.length - 1];

    if (lastMessage.role === 'user') {
      return true;
    }

    return (
      lastMessage.role === 'assistant' &&
      !!this.chatFacade.errorMessage
    );
  }
  get loading(): boolean {
    return (
      this.chatFacade.loading ||
      this.sessionFacade.loading
    );
  }

  get streaming(): boolean {
    return this.chatFacade.streaming;
  }

  get errorMessage(): string {
    return this.chatFacade.errorMessage;
  }

  set errorMessage(value: string) {
    this.chatFacade.errorMessage = value;
  }

  get sessions(): ChatSession[] {
    return this.sessionFacade.sessions;
  }

  get currentSessionId(): string {
    return this.sessionFacade.currentSessionId;
  }

  get currentSession(): ChatSession | undefined {
    return this.sessionFacade.currentSession;
  }

  get messages(): ChatMessage[] {
    return this.currentSession?.messages ?? [];
  }

  get uploadedFile(): UploadedFile | null {
    return this.fileAttachmentService.uploadedFile;
  }

  get showFilePreview(): boolean {
    return this.fileAttachmentService.showFilePreview;
  }

  // Model management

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

    } catch (error) {
      console.error('Load models failed', error);
      this.errorMessage = '获取 AI 模型列表失败';
    }
  }

  changeProvider(providerId: string): void {
    this.selectedProvider = providerId;

    const provider = this.providers.find(
      p => p.id === providerId
    );

    this.selectedModel = provider?.defaultModel ?? '';
  }

  // Session management

  async loadSessions(): Promise<void> {
    try {
      await this.sessionFacade.loadSessions();

      this.restoreSessionModel();

    } catch (error) {
      console.error('Load sessions failed', error);
      this.errorMessage = '加载历史会话失败';
    }
  }

  async createSession(): Promise<void> {
    if (
      this.loading ||
      !this.selectedProvider ||
      !this.selectedModel
    ) {
      return;
    }

    try {
      await this.sessionFacade.createSession(
        this.selectedProvider,
        this.selectedModel
      );

    } catch (error) {
      console.error('Create session failed', error);
      this.errorMessage = '创建会话失败';
    }
  }

  async selectSession(id: string): Promise<void> {
    if (this.loading) {
      return;
    }

    try {
      await this.sessionFacade.selectSession(id);
      this.restoreSessionModel();

    } catch (error) {
      console.error('Select session failed', error);
      this.errorMessage = '切换会话失败';
    }
  }

  async deleteSession(id: string): Promise<void> {
    if (this.loading) {
      return;
    }

    if (!window.confirm('确定删除这个聊天会话吗？')) {
      return;
    }

    try {
      await this.sessionFacade.deleteSession(id);
      this.restoreSessionModel();

    } catch (error) {
      console.error('Delete session failed', error);
      this.errorMessage = '删除会话失败';
    }
  }

  private restoreSessionModel(): void {
    const session = this.currentSession;

    if (!session) {
      return;
    }

    this.selectedProvider = session.provider;
    this.selectedModel = session.model;
  }

  // File management

  onFileUploaded(file: UploadedFile): void {
    this.fileAttachmentService.setFile(file);
  }

  removeUploadedFile(): void {
    this.fileAttachmentService.removeFile();
  }

  toggleFilePreview(): void {
    this.fileAttachmentService.togglePreview();
  }

  formatFileSize(bytes: number): string {
    return this.fileAttachmentService.formatFileSize(bytes);
  }

  private speakLatestAnswer(): void {
   const messages = this.currentSession?.messages ?? [];
   const answer = [...messages].reverse().find(m => m.role === 'assistant' && m.status === 'Completed');
   if (answer) this.tts.speak(answer.content);
 }

 // Chat management

  async onMessageSent(text: string): Promise<void> {

    if (this.loading) {
      return;
    }

    if (this.uploadedFile) {
      await this.analyzeUploadedFile(text);
      return;
    }

    if (!this.selectedProvider || !this.selectedModel) {
      this.errorMessage = '请先选择 AI 模型';
      return;
    }

    this.chatInput?.clearMessage();

    this.tts.stop();
    const result: ChatSendResult =
      await this.chatFacade.sendMessage(
        text,
        this.selectedProvider,
        this.selectedModel
      );

    if (result === 'completed') this.speakLatestAnswer();
    if (result === 'failed') {
      this.chatInput?.setMessage(text);
    }
  }


  stopGeneration(): void {
    this.tts.stop();
    this.chatFacade.stopGeneration();
  }

  // File analysis

  async analyzeUploadedFile(
    question: string
  ): Promise<void> {

    const file = this.uploadedFile;

    if (!file || this.loading) {
      return;
    }

    if (!this.selectedProvider || !this.selectedModel) {
      this.errorMessage = '请先选择 AI 模型';
      return;
    }

    const validationError =
      this.fileAnalysisService.validateFile(file);

    if (validationError) {
      this.errorMessage = validationError;
      return;
    }

    const confirmed = window.confirm(
      `确定将文件 "${file.fileName}" 的内容发送给当前 AI 服务进行分析吗？`
    );

    if (!confirmed) {
      return;
    }

    const prompt = this.fileAnalysisService.buildPrompt(
      file,
      question
    );

    this.chatInput?.clearMessage();

    this.tts.stop();
    const result = await this.chatFacade.sendMessage(
      question,
      this.selectedProvider,
      this.selectedModel,
      prompt
    );

    if (result === 'completed') this.speakLatestAnswer();
    if (result === 'failed') {
      this.chatInput?.setMessage(question);
    }
  }
  async retryLastResponse(): Promise<void> {
    if (this.loading) {
      return;
    }

    this.tts.stop();
    const result = await this.chatFacade.retryLastResponse();
    if (result === 'completed') this.speakLatestAnswer();
  }
}
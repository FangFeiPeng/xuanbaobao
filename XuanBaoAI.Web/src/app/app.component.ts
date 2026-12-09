import {
  Component,
  OnInit,
  AfterViewChecked,
  ElementRef,
  Renderer2,
  ViewChild
} from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { MarkdownService } from './services/markdown.service';
import {
  ChatService,
  ChatMessage,
  ChatSession,
  AIProvider
} from './services/chat.service';

@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.scss']
})
export class AppComponent implements OnInit, AfterViewChecked {

  @ViewChild('chatArea') chatArea?: ElementRef<HTMLElement>;
  private streamController?: AbortController;
  streaming = false;
  title = 'XuanBaoAI';
  copied = false;
  providers: AIProvider[] = [];
  // 是否自动跟随最新消息
  autoScroll = true;

  // 是否显示回到底部按钮
  showScrollToBottom = false;

  // 滚动到底部的距离阈值
  private readonly scrollThreshold = 100;
  selectedProvider = '';
  selectedModel = '';

  sessions: ChatSession[] = [];
  currentSessionId = '';

  inputMessage = '';
  loading = false;
  errorMessage = '';

  constructor(
    private chatService: ChatService,
    public markdownService: MarkdownService,
    private renderer: Renderer2
  ) { }

  async ngOnInit(): Promise<void> {
    await this.loadModels();
    await this.loadSessions();
  }
  ngAfterViewChecked(): void {
    this.initializeCodeBlocks();
  }

  private initializeCodeBlocks(): void {

    const container = this.chatArea?.nativeElement;

    if (!container) {
      return;
    }

    const codeBlocks = container.querySelectorAll(
      '.markdown-content pre'
    );

    codeBlocks.forEach(pre => {

      const preElement = pre as HTMLElement;

      // 已处理的代码块不重复创建按钮
      if (preElement.dataset['copyInitialized'] === 'true') {
        return;
      }

      preElement.dataset['copyInitialized'] = 'true';

      const codeElement =
        preElement.querySelector('code');

      if (!codeElement) {
        return;
      }

      // 获取代码语言
      const languageClass = Array.from(
        codeElement.classList
      ).find(c => c.startsWith('language-'));

      const language = languageClass
        ? languageClass.replace('language-', '')
        : 'text';

      // 创建外层容器
      const wrapper = this.renderer.createElement('div');

      this.renderer.addClass(
        wrapper,
        'code-block-wrapper'
      );

      // 创建工具栏
      const toolbar = this.renderer.createElement('div');

      this.renderer.addClass(
        toolbar,
        'code-toolbar'
      );

      // 语言标签
      const languageLabel =
        this.renderer.createElement('span');

      this.renderer.addClass(
        languageLabel,
        'code-language'
      );

      this.renderer.appendChild(
        languageLabel,
        this.renderer.createText(language)
      );

      // 复制按钮
      const copyButton =
        this.renderer.createElement('button');

      this.renderer.setAttribute(
        copyButton,
        'type',
        'button'
      );

      this.renderer.addClass(
        copyButton,
        'copy-code-btn'
      );

      this.renderer.appendChild(
        copyButton,
        this.renderer.createText('复制代码')
      );

      // 组装工具栏
      this.renderer.appendChild(
        toolbar,
        languageLabel
      );

      this.renderer.appendChild(
        toolbar,
        copyButton
      );

      // 在原来的 pre 外面创建 wrapper
      const parent = preElement.parentNode;

      if (!parent) {
        return;
      }

      this.renderer.insertBefore(
        parent,
        wrapper,
        preElement
      );

      this.renderer.appendChild(
        wrapper,
        toolbar
      );

      this.renderer.appendChild(
        wrapper,
        preElement
      );

      // 绑定复制事件
      this.renderer.listen(
        copyButton,
        'click',
        () => {
          void this.copyCodeBlock(
            codeElement,
            copyButton
          );
        }
      );
    });
  }

  get currentSession(): ChatSession | undefined {
    return this.sessions.find(
      s => s.id === this.currentSessionId
    );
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
  renderMarkdown(content: string): string {
    return this.markdownService.render(content);
  }

  // 加载数据库中的历史会话
  async loadSessions(): Promise<void> {
    try {
      const result = await firstValueFrom(
        this.chatService.getSessions()
      );

      this.sessions = result.map(s => ({
        ...s,
        messages: [],
        loaded: false
      }));

      if (this.sessions.length > 0) {
        await this.selectSession(this.sessions[0].id);
      }

    } catch {
      this.errorMessage = '加载历史会话失败';
    }
  }

  // 创建新会话
  async createSession(): Promise<void> {
    if (this.loading || !this.selectedProvider ||
      !this.selectedModel) {
      return;
    }

    this.loading = true;
    this.errorMessage = '';

    try {
      const result = await firstValueFrom(
        this.chatService.createSession(
          '新对话',
          this.selectedProvider,
          this.selectedModel
        )
      );

      const session: ChatSession = {
        id: result.sessionId,
        title: '新对话',
        provider: this.selectedProvider,
        model: this.selectedModel,
        messages: [],
        loaded: true
      };

      this.sessions.unshift(session);
      this.currentSessionId = session.id;

    } catch {
      this.errorMessage = '创建会话失败';
    } finally {
      this.loading = false;
    }
  }

  // 切换会话
  async selectSession(id: string): Promise<void> {
    if (this.loading) return;

    const session = this.sessions.find(s => s.id === id);

    if (!session) return;

    this.currentSessionId = id;

    // 恢复会话对应的模型
    this.selectedProvider = session.provider;
    this.selectedModel = session.model;

    if (session.loaded) return;

    this.loading = true;

    try {
      session.messages = await firstValueFrom(
        this.chatService.getMessages(id)
      );

      session.loaded = true;

    } catch {
      this.errorMessage = '加载聊天消息失败';
    } finally {
      this.loading = false;
    }
  }

  // 删除会话
  async deleteSession(id: string): Promise<void> {
    if (this.loading) return;

    if (!confirm('确定删除这个聊天会话吗？')) {
      return;
    }

    this.loading = true;

    try {
      await firstValueFrom(
        this.chatService.deleteSession(id)
      );

      this.sessions = this.sessions.filter(
        s => s.id !== id
      );

      if (this.currentSessionId === id) {
        this.currentSessionId = '';

        if (this.sessions.length > 0) {
          const nextSession = this.sessions[0];
          this.currentSessionId = nextSession.id;
          this.selectedProvider = nextSession.provider;
          this.selectedModel = nextSession.model;

          if (!nextSession.loaded) {
            nextSession.messages = await firstValueFrom(
              this.chatService.getMessages(nextSession.id)
            );
            nextSession.loaded = true;
          }
        }
      }

    } catch {
      this.errorMessage = '删除会话或加载下一会话失败';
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

        const result = await firstValueFrom(
          this.chatService.createSession(
            text.slice(0, 20),
            this.selectedProvider,
            this.selectedModel
          )
        );

        session = {
          id: result.sessionId,
          title: text.slice(0, 20),
          provider: this.selectedProvider,
          model: this.selectedModel,
          messages: [],
          loaded: true
        };

        this.sessions.unshift(session);
        this.currentSessionId = session.id;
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
      this.autoScroll = true;
      requestAnimationFrame(() => {
        this.scrollToBottom(false);
      });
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
      this.sessions = [
        session,
        ...this.sessions.filter(s => s.id !== currentId)
      ];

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
          if (this.autoScroll) {
            requestAnimationFrame(() => {
              this.scrollToBottom(false);
            });
          }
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

  /**
   * 复制文本内容到剪贴板的方法
   * @param content - 要复制的文本内容
   * @returns Promise<void> - 异步操作，返回一个空Promise
   */
  async copyMessage(content: string): Promise<void> {
    try {
      // 使用navigator.clipboard API将文本写入剪贴板
      await navigator.clipboard.writeText(content);
      // 设置复制状态为true，表示复制成功
      this.copied = true;

      // 设置一个2秒的定时器，之后将复制状态重置为false
      setTimeout(() => {
        this.copied = false;
      }, 2000);

    } catch (error) {
      // 如果复制过程中出现错误，在控制台输出错误信息
      console.error('复制失败', error);
    }
  }
  /**
   * 复制代码块到剪贴板的异步方法
   * @param codeElement 包含代码的DOM元素
   * @param copyButton 触发复制操作的按钮元素
   */
  private async copyCodeBlock(
    codeElement: Element,      // 包含要复制的代码的DOM元素
    copyButton: HTMLButtonElement  // 用于触发的复制按钮
  ): Promise<void> {    // 返回一个Promise，表示异步操作

    // 获取代码内容，如果为空则使用空字符串
    const code = codeElement.textContent ?? '';

    try {
      // 尝试将代码写入剪贴板
      await navigator.clipboard.writeText(code);

      // 复制成功后更新按钮文本为"已复制"
      copyButton.textContent = '已复制';

      // 设置2秒后恢复按钮原始文本
      setTimeout(() => {
        // 检查按钮是否仍然存在于DOM中
        if (copyButton.isConnected) {
          copyButton.textContent = '复制代码';
        }
      }, 2000);

    } catch (error) {
      // 复制失败时在控制台记录错误
      console.error('复制代码失败', error);

      // 如果按钮仍然存在于DOM中，更新按钮文本为"复制失败"
      if (copyButton.isConnected) {
        copyButton.textContent = '复制失败';
      }
    }
  }
  // 检测用户是否正在查看历史消息
  /**
   * 处理聊天区域滚动事件的函数
   * 当用户滚动聊天区域时，自动判断是否需要启用自动滚动或显示"滚动到底部"按钮
   */
  onChatScroll(): void {

    // 获取聊天区域的DOM元素
    const element = this.chatArea?.nativeElement;

    // 如果元素不存在，则直接返回
    if (!element) return;

    // 计算当前滚动位置到底部的距离
    const distanceToBottom =
      element.scrollHeight - // 元素的总高度
      element.scrollTop -   // 已滚动的距离
      element.clientHeight; // 可视区域的高度

    // 判断是否启用自动滚动
    // 当距离底部的距离小于设定的阈值时，启用自动滚动
    this.autoScroll =
      distanceToBottom < this.scrollThreshold;

    // 显示或隐藏"滚动到底部"按钮
    // 当未启用自动滚动时显示按钮，反之隐藏
    this.showScrollToBottom = !this.autoScroll;
  }

  // 滚动到底部
  /**
   * 滚动到聊天区域底部的方法
   * @param smooth 是否使用平滑滚动，默认为true
   */
  scrollToBottom(smooth = true): void {

    // 获取聊天区域的DOM元素
    const element = this.chatArea?.nativeElement;

    // 如果元素不存在，则直接返回
    if (!element) return;

    // 执行滚动操作
    element.scrollTo({
      top: element.scrollHeight, // 滚动到元素的底部
      behavior: smooth ? 'smooth' : 'auto' // 根据参数选择平滑滚动或立即滚动
    });



    // 更新状态变量
    this.autoScroll = true; // 设置自动滚动为true
    this.showScrollToBottom = false; // 隐藏滚动到底部的按钮
  }
  // 判断消息是否正在流式生成
  isStreamingMessage(message: ChatMessage): boolean {
    if (!this.streaming) {
      return false;
    }

    const session = this.currentSession;

    if (!session || session.messages.length === 0) {
      return false;
    }

    const lastMessage =
      session.messages[session.messages.length - 1];

    return (
      lastMessage === message &&
      message.role === 'assistant'
    );
  }
}

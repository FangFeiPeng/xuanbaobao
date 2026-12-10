import {
  Component,
  Input,
  ViewChild,
  EventEmitter,
  Output,
  ElementRef,
  AfterViewChecked
} from '@angular/core';

import { ChatMessage } from '../../../core/models/chat-message.model';

@Component({
  selector: 'app-chat-window',
  templateUrl: './chat-window.component.html',
  styleUrls: ['./chat-window.component.scss']
})
export class ChatWindowComponent implements AfterViewChecked {

  @Input() messages: ChatMessage[] = [];
  @Input() streaming = false;
  @Input() loading = false;
  @Input() canRetry = false;
  @Output() retryRequested = new EventEmitter<void>();
  @ViewChild('chatArea')
  chatArea?: ElementRef<HTMLElement>;

  autoScroll = true;
  showScrollToBottom = false;

  private readonly scrollThreshold = 100;
  private lastScrollHeight = 0;

  copiedMessage: ChatMessage | null = null;

  ngAfterViewChecked(): void {
    const element = this.chatArea?.nativeElement;

    if (!element) {
      return;
    }

    if (element.scrollHeight !== this.lastScrollHeight) {
      this.lastScrollHeight = element.scrollHeight;

      if (this.autoScroll) {
        element.scrollTop = element.scrollHeight;
      }
    }
  }

  onChatScroll(): void {
    const element = this.chatArea?.nativeElement;

    if (!element) {
      return;
    }

    const distance =
      element.scrollHeight -
      element.scrollTop -
      element.clientHeight;

    this.autoScroll = distance < this.scrollThreshold;
    this.showScrollToBottom = !this.autoScroll;
  }

  scrollToBottom(): void {
    const element = this.chatArea?.nativeElement;

    if (!element) {
      return;
    }

    element.scrollTo({
      top: element.scrollHeight,
      behavior: 'smooth'
    });

    this.autoScroll = true;
    this.showScrollToBottom = false;
  }

  isStreamingMessage(message: ChatMessage): boolean {
    if (!this.streaming || this.messages.length === 0) {
      return false;
    }

    return (
      this.messages[this.messages.length - 1] === message &&
      message.role === 'assistant'
    );
  }

  async copyMessage(message: ChatMessage): Promise<void> {
    try {
      await navigator.clipboard.writeText(message.content);

      this.copiedMessage = message;

      setTimeout(() => {
        if (this.copiedMessage === message) {
          this.copiedMessage = null;
        }
      }, 2000);

    } catch (error) {
      console.error('Copy failed', error);
    }
  }
  retry(): void {
  this.retryRequested.emit();
}
}
import {
  Component,
  EventEmitter,
  Input,
  Output
} from '@angular/core';

@Component({
  selector: 'app-chat-input',
  templateUrl: './chat-input.component.html',
  styleUrls: ['./chat-input.component.scss']
})
export class ChatInputComponent {

  @Input() loading = false;
  @Input() streaming = false;
  @Input() disabled = false;

  @Output() messageSent = new EventEmitter<string>();
  @Output() stopRequested = new EventEmitter<void>();

  message = '';

  send(): void {
    const text = this.message.trim();

    if (!text || this.loading || this.disabled) {
      return;
    }

    this.messageSent.emit(text);
  }

  stop(): void {
    this.stopRequested.emit();
  }
  clearMessage(): void {
    this.message = '';
  }
setMessage(text: string): void {
  this.message = text;
}
  onKeyDown(event: KeyboardEvent): void {
    if (
      event.key === 'Enter' &&
      !event.shiftKey &&
      !event.isComposing
    ) {
      event.preventDefault();
      this.send();
    }
  }
}
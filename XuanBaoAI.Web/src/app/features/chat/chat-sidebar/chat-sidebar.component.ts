import {
  Component,
  EventEmitter,
  Input,
  Output
} from '@angular/core';

import {
  ChatSession
} from '../../../core/models/chat-session.model';

@Component({
  selector: 'app-chat-sidebar',
  templateUrl: './chat-sidebar.component.html',
  styleUrls: ['./chat-sidebar.component.scss']
})
export class ChatSidebarComponent {

  @Input() sessions: ChatSession[] = [];
  @Input() currentSessionId = '';
  @Input() loading = false;

  @Output() newSession = new EventEmitter<void>();
  @Output() sessionSelected = new EventEmitter<string>();
  @Output() sessionDeleted = new EventEmitter<string>();

  create(): void {
    this.newSession.emit();
  }

  select(id: string): void {
    this.sessionSelected.emit(id);
  }

  delete(id: string, event: MouseEvent): void {
    event.stopPropagation();
    this.sessionDeleted.emit(id);
  }
}
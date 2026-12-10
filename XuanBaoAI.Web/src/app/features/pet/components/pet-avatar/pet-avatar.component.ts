import { Component, OnDestroy, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Subscription } from 'rxjs';

import { PetStateService } from '../../services/pet-state.service';
import { PetChatBridgeService } from '../../services/pet-chat-bridge.service';
import { PetAutonomyService } from '../../services/pet-autonomy.service';
import { PetState } from '../../models/pet-state.model';
import { Live2dCanvasComponent } from './live2d-canvas.component';

@Component({
  selector: 'app-pet-avatar',
  standalone: true,
  imports: [CommonModule, Live2dCanvasComponent],
  templateUrl: './pet-avatar.component.html',
  styleUrls: ['./pet-avatar.component.scss']
})
export class PetAvatarComponent implements OnDestroy {

  state: PetState;
  private subscription: Subscription;
  x = Math.max(0, window.innerWidth - 190);
  y = Math.max(0, window.innerHeight - 225);
  skin: 'placeholder' | 'custom' | 'live2d' = 'placeholder';
  customImageAvailable = true;
  private pointer?: { id: number; x: number; y: number; originX: number; originY: number; moved: boolean };

  get statusText(): string {
    switch (this.state.action) {
      case 'thinking': return '正在思考...';
      case 'talking': return '正在回答';
      case 'sleeping': return 'Zzz...';
      case 'playing': return '玩耍中';
      default: return this.state.emotion === 'sad' ? '出了点小问题' : '点我互动 · 拖动移动';
    }
  }

  @HostListener('window:resize')
  keepInView(): void {
    this.x = Math.max(0, Math.min(this.x, window.innerWidth - 150));
    this.y = Math.max(0, Math.min(this.y, window.innerHeight - 180));
  }

  onPointerDown(event: PointerEvent): void {
    if (event.button !== 0) return;
    this.pointer = { id: event.pointerId, x: event.clientX, y: event.clientY,
      originX: this.x, originY: this.y, moved: false };
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  }

  onPointerMove(event: PointerEvent): void {
    const p = this.pointer;
    if (!p || p.id !== event.pointerId) return;
    const dx = event.clientX - p.x;
    const dy = event.clientY - p.y;
    if (Math.abs(dx) + Math.abs(dy) > 6) p.moved = true;
    if (!p.moved) return;
    this.x = Math.max(0, Math.min(p.originX + dx, window.innerWidth - 150));
    this.y = Math.max(0, Math.min(p.originY + dy, window.innerHeight - 180));
  }

  onPointerUp(event: PointerEvent): void {
    const p = this.pointer;
    if (!p || p.id !== event.pointerId) return;
    this.pointer = undefined;
    if (p.moved) {
      localStorage.setItem('xuanbao.pet.position', JSON.stringify({ x: this.x, y: this.y }));
    } else {
      this.autonomy.interact();
    }
  }

  onCustomImageError(): void {
    this.customImageAvailable = false;
  }

  toggleSkin(event: MouseEvent): void {
    event.stopPropagation();
    this.skin = this.skin === 'placeholder' ? 'live2d' : this.skin === 'live2d' ? 'custom' : 'placeholder';
    this.customImageAvailable = true;
    localStorage.setItem('xuanbao.pet.skin', this.skin);
  }


  constructor(
    private readonly petState: PetStateService,
    private readonly petChat: PetChatBridgeService,
    private readonly autonomy: PetAutonomyService
  ) {
    try {
      const pos = JSON.parse(localStorage.getItem('xuanbao.pet.position') || 'null');
      if (pos && Number.isFinite(pos.x) && Number.isFinite(pos.y)) {
        this.x = pos.x; this.y = pos.y;
      }
      const savedSkin = localStorage.getItem('xuanbao.pet.skin');
      this.skin = savedSkin === 'custom' || savedSkin === 'live2d' ? savedSkin : 'placeholder';
    } catch { /* ignore invalid saved settings */ }
    this.keepInView();
    this.autonomy.start();
    this.state = this.petState.currentState;

    this.subscription = this.petState.state$.subscribe(state => {
      this.state = state;
    });
  }


  ngOnDestroy(): void {
    this.autonomy.stop();
    this.subscription.unsubscribe();
  }
}
import { Injectable } from '@angular/core';
import { PetStateService } from './pet-state.service';
import { PetChatBridgeService } from './pet-chat-bridge.service';

/** Local, low-cost pet behaviors; never calls an AI provider. */
@Injectable({ providedIn: 'root' })
export class PetAutonomyService {
  private timer?: ReturnType<typeof setInterval>;
  private idleSince = Date.now();
  private lastMotion = 0;
  private readonly sleepAfterMs = 90000;
  private readonly motionEveryMs = 12000;

  constructor(
    private readonly pet: PetStateService,
    private readonly chat: PetChatBridgeService
  ) {}

  start(): void {
    if (this.timer) return;
    this.idleSince = Date.now();
    this.timer = setInterval(() => this.tick(), 1000);
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = undefined;
  }

  interact(): void {
    if (this.chat.isActive) return;
    this.idleSince = Date.now();
    this.lastMotion = Date.now();
    this.pet.setEmotion('happy');
    this.pet.setAction('playing');
    setTimeout(() => {
      if (!this.chat.isActive && Date.now() - this.lastMotion >= 1400) {
        this.pet.reset();
      }
    }, 1500);
  }

  private tick(): void {
    if (this.chat.isActive || !this.pet.currentState.visible || document.hidden) {
      // Paused time does not count toward inactivity.
      this.idleSince = Date.now();
      return;
    }
    const now = Date.now();
    const action = this.pet.currentState.action;
    if (now - this.idleSince >= this.sleepAfterMs) {
      if (action !== 'sleeping') {
        this.pet.setEmotion('neutral');
        this.pet.setAction('sleeping');
      }
      return;
    }
    if (action === 'playing') return;
    if (now - this.lastMotion >= this.motionEveryMs) {
      this.lastMotion = now;
      // Brief playful motion while waiting for user interaction.
      this.pet.setAction('playing');
      setTimeout(() => {
        if (!this.chat.isActive && this.pet.currentState.action === 'playing'
            && Date.now() - this.idleSince < this.sleepAfterMs) {
          this.pet.setAction('idle');
        }
      }, 1100);
    }
  }
}

import { Injectable } from '@angular/core';
import { PetStateService } from './pet-state.service';

/** Keeps chat lifecycle and pet presentation loosely coupled. */
@Injectable({ providedIn: 'root' })
export class PetChatBridgeService {
  private active = false;
  private generation = 0;

  constructor(private readonly pet: PetStateService) {}

  get isActive(): boolean { return this.active; }

  start(): void {
    this.generation++;
    this.active = true;
    this.pet.setEmotion('thinking');
    this.pet.setAction('thinking');
  }

  onChunk(chunk: string): void {
    if (!this.active || !chunk) return;
    this.pet.setEmotion('happy');
    this.pet.setAction('talking');
  }

  finish(result: 'completed' | 'cancelled' | 'failed'): void {
    const token = ++this.generation;
    this.active = false;
    if (result === 'failed') {
      this.pet.setEmotion('sad');
      this.pet.setAction('idle');
      window.setTimeout(() => {
        if (this.generation === token && !this.active) this.pet.reset();
      }, 1800);
    } else {
      this.pet.reset();
    }
  }
}

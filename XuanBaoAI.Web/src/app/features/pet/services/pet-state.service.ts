import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

import {
  PetState,
  PetEmotion,
  PetAction
} from '../models/pet-state.model';

@Injectable({
  providedIn: 'root'
})
export class PetStateService {

  private readonly initialState: PetState = {
    emotion: 'neutral',
    action: 'idle',
    visible: true
  };

  private readonly stateSubject =
    new BehaviorSubject<PetState>(this.initialState);

  readonly state$ = this.stateSubject.asObservable();

  get currentState(): PetState {
    return this.stateSubject.value;
  }

  setEmotion(emotion: PetEmotion): void {
    this.updateState({ emotion });
  }

  setAction(action: PetAction): void {
    this.updateState({ action });
  }

  setVisible(visible: boolean): void {
    this.updateState({ visible });
  }

  reset(): void {
    this.stateSubject.next({ ...this.initialState });
  }

  private updateState(patch: Partial<PetState>): void {
    this.stateSubject.next({
      ...this.currentState,
      ...patch
    });
  }
}
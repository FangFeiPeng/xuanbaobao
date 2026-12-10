import { Component, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Subscription } from 'rxjs';

import { PetStateService } from '../../services/pet-state.service';
import { PetState } from '../../models/pet-state.model';

@Component({
  selector: 'app-pet-avatar',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './pet-avatar.component.html',
  styleUrls: ['./pet-avatar.component.scss']
})
export class PetAvatarComponent implements OnDestroy {

  state: PetState;
  private subscription: Subscription;

  constructor(
    private readonly petState: PetStateService
  ) {
    this.state = this.petState.currentState;

    this.subscription = this.petState.state$.subscribe(state => {
      this.state = state;
    });
  }

  onPetClick(): void {
    this.petState.setEmotion('happy');
    this.petState.setAction('talking');

    window.setTimeout(() => {
      this.petState.setEmotion('neutral');
      this.petState.setAction('idle');
    }, 1500);
  }

  ngOnDestroy(): void {
    this.subscription.unsubscribe();
  }
}
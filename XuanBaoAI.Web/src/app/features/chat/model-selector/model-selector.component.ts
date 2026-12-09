import {
  Component,
  EventEmitter,
  Input,
  Output
} from '@angular/core';

import {
  AIProvider
} from '../../../core/models/ai-provider.model';

@Component({
  selector: 'app-model-selector',
  templateUrl: './model-selector.component.html',
  styleUrls: ['./model-selector.component.scss']
})
export class ModelSelectorComponent {

  @Input() providers: AIProvider[] = [];
  @Input() selectedProvider = '';
  @Input() selectedModel = '';
  @Input() disabled = false;

  @Output() providerChanged = new EventEmitter<string>();
  @Output() modelChanged = new EventEmitter<string>();

  get availableModels(): string[] {
    const provider = this.providers.find(
      p => p.id === this.selectedProvider
    );

    return provider?.models ?? [];
  }

  onProviderChange(value: string): void {
    this.providerChanged.emit(value);
  }

  onModelChange(value: string): void {
    this.modelChanged.emit(value);
  }
}
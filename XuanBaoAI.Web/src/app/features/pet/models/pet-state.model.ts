export type PetEmotion =
  | 'neutral'
  | 'happy'
  | 'thinking'
  | 'sad'
  | 'surprised';

export type PetAction =
  | 'idle'
  | 'talking'
  | 'listening'
  | 'thinking'
  | 'sleeping'
  | 'playing';

export interface PetState {
  emotion: PetEmotion;
  action: PetAction;
  visible: boolean;
}
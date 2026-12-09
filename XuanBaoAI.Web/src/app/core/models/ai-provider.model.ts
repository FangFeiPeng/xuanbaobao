export interface AIProvider {
  id: string;
  name: string;
  defaultModel: string;
  models: string[];
}
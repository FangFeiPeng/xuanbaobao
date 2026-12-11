import { Injectable } from '@angular/core';

/** Browser speech synthesis; no external API key or TTS server required. */
@Injectable({ providedIn: 'root' })
export class PetTtsService {
  enabled = false;
  voiceName = '';
  rate = 1;

  constructor() {
    try { this.enabled = localStorage.getItem('xuanbao.tts.enabled') === 'true'; } catch { /* private mode */ }
  }

  toggle(): void {
    this.enabled = !this.enabled;
    try { localStorage.setItem('xuanbao.tts.enabled', String(this.enabled)); } catch { /* ignore */ }
    if (!this.enabled) this.stop();
  }

  stop(): void {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  }

  speak(text: string): void {
    if (!this.enabled || !('speechSynthesis' in window)) return;
    const clean = text.replace(/```[\s\S]*?```/g, '代码片段。')
      .replace(/https?:\/\/\S+/g, '链接。')
      .replace(/[`*_#>\[\]{}]/g, '').trim();
    if (!clean) return;
    this.stop();
    const utterance = new SpeechSynthesisUtterance(clean.slice(0, 5000));
    utterance.lang = 'zh-CN';
    utterance.rate = this.rate;
    const voices = window.speechSynthesis.getVoices();
    const voice = voices.find(v => v.name === this.voiceName) || voices.find(v => v.lang.toLowerCase().startsWith('zh'));
    if (voice) utterance.voice = voice;
    window.speechSynthesis.speak(utterance);
  }
}

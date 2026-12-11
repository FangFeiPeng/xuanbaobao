import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class BrowserTtsService {
  enabled = false;
  rate = 1;
  voiceName = '';
  readonly speaking$ = new BehaviorSubject<boolean>(false);
  constructor() {
    try {
      this.enabled = localStorage.getItem('xuanbao.tts') === 'true';
      this.voiceName = localStorage.getItem('xuanbao.tts.voice') || '';
    } catch { /* private browsing */ }
  }
  get voices(): SpeechSynthesisVoice[] {
    return typeof speechSynthesis === 'undefined' ? [] : speechSynthesis.getVoices().filter(v => v.lang.toLowerCase().startsWith('zh'));
  }
  setVoice(name: string): void {
    this.voiceName = name;
    try { localStorage.setItem('xuanbao.tts.voice', name); } catch { /* ignore */ }
  }
  toggle(): void {
    this.enabled = !this.enabled;
    try { localStorage.setItem('xuanbao.tts', String(this.enabled)); } catch { /* ignore */ }
    if (!this.enabled) this.stop();
  }
  stop(): void {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    this.speaking$.next(false);
  }
  speak(text: string): void {
    if (!this.enabled || !('speechSynthesis' in window)) return;
    const clean = text.replace(/```[\s\S]*?```/g, '代码片段。')
      .replace(/https?:\/\/\S+/g, '链接。').replace(/[`*_#>]/g, '').trim();
    if (!clean) return;
    this.stop();
    const utterance = new SpeechSynthesisUtterance(clean.slice(0, 5000));
    utterance.lang = 'zh-CN';
    utterance.rate = this.rate;
    utterance.onstart = () => this.speaking$.next(true);
    utterance.onend = () => this.speaking$.next(false);
    utterance.onerror = () => this.speaking$.next(false);
    const voice = this.voices.find(v => v.name === this.voiceName) || this.voices[0];
    if (voice) utterance.voice = voice;
    window.speechSynthesis.speak(utterance);
  }
}

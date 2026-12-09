import {
  Component,
  Input,
  AfterViewChecked,
  ElementRef,
  ViewChild,
  Renderer2,
  OnDestroy
} from '@angular/core';

import { MarkdownService } from '../../../services/markdown.service';

@Component({
  selector: 'app-markdown-viewer',
  templateUrl: './markdown-viewer.component.html',
  styleUrls: ['./markdown-viewer.component.scss']
})
export class MarkdownViewerComponent
  implements AfterViewChecked, OnDestroy {

  @Input() content = '';

  @ViewChild('markdownContainer')
  markdownContainer?: ElementRef<HTMLElement>;

  private listeners: Array<() => void> = [];

  constructor(
    public markdownService: MarkdownService,
    private renderer: Renderer2
  ) {}

  renderMarkdown(): string {
    return this.markdownService.render(this.content);
  }

  ngAfterViewChecked(): void {
    this.initializeCodeBlocks();
  }

  private initializeCodeBlocks(): void {
    const container =
      this.markdownContainer?.nativeElement;

    if (!container) {
      return;
    }

    const blocks = container.querySelectorAll('pre');

    blocks.forEach(block => {
      const pre = block as HTMLElement;

      if (pre.dataset['initialized'] === 'true') {
        return;
      }

      const codeElement = pre.querySelector('code');

      if (!codeElement) {
        return;
      }

      pre.dataset['initialized'] = 'true';

      const languageClass = Array.from(
        codeElement.classList
      ).find(name => name.startsWith('language-'));

      const language = languageClass
        ? languageClass.replace('language-', '')
        : 'text';

      const wrapper =
        this.renderer.createElement('div');

      this.renderer.addClass(
        wrapper,
        'code-block-wrapper'
      );

      const toolbar =
        this.renderer.createElement('div');

      this.renderer.addClass(
        toolbar,
        'code-toolbar'
      );

      const label =
        this.renderer.createElement('span');

      this.renderer.appendChild(
        label,
        this.renderer.createText(language)
      );

      const button =
        this.renderer.createElement('button');

      this.renderer.setAttribute(
        button,
        'type',
        'button'
      );

      this.renderer.addClass(
        button,
        'copy-code-btn'
      );

      this.renderer.appendChild(
        button,
        this.renderer.createText('Copy')
      );

      this.renderer.appendChild(toolbar, label);
      this.renderer.appendChild(toolbar, button);

      const parent = pre.parentNode;

      if (!parent) {
        return;
      }

      this.renderer.insertBefore(
        parent,
        wrapper,
        pre
      );

      this.renderer.appendChild(wrapper, toolbar);
      this.renderer.appendChild(wrapper, pre);

      const unlisten = this.renderer.listen(
        button,
        'click',
        () => {
          void this.copyCode(codeElement, button);
        }
      );

      this.listeners.push(unlisten);
    });
  }

  private async copyCode(
    codeElement: Element,
    button: HTMLButtonElement
  ): Promise<void> {
    try {
      await navigator.clipboard.writeText(
        codeElement.textContent ?? ''
      );

      button.textContent = 'Copied';

      setTimeout(() => {
        if (button.isConnected) {
          button.textContent = 'Copy';
        }
      }, 2000);

    } catch (error) {
      console.error('Copy failed', error);
      button.textContent = 'Failed';
    }
  }

  ngOnDestroy(): void {
    this.listeners.forEach(unlisten => unlisten());
    this.listeners = [];
  }
}
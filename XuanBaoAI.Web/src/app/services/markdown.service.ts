import { Injectable } from '@angular/core';
import { marked } from 'marked';
import hljs from 'highlight.js';

@Injectable({
  providedIn: 'root'
})
export class MarkdownService {

  constructor() {
    marked.setOptions({
      gfm: true,
      breaks: true,
      highlight: (code: string, language: string) => {
        if (language && hljs.getLanguage(language)) {
          return hljs.highlight(code, {
            language,
            ignoreIllegals: true
          }).value;
        }

        return code;
      }
    });
  }

  render(content: string): string {
    return marked.parse(content || '') as string;
  }
}
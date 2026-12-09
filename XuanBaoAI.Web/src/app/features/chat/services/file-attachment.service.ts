import { Injectable } from '@angular/core';

import { UploadedFile } from '../../../core/models/uploaded-file.model';

@Injectable({
  providedIn: 'root'
})
export class FileAttachmentService {

  uploadedFile: UploadedFile | null = null;

  showFilePreview = false;

  setFile(file: UploadedFile): void {
    this.uploadedFile = file;
    this.showFilePreview = false;
  }

  removeFile(): void {
    this.uploadedFile = null;
    this.showFilePreview = false;
  }

  togglePreview(): void {
    if (!this.uploadedFile) {
      return;
    }

    this.showFilePreview = !this.showFilePreview;
  }

  formatFileSize(bytes: number): string {
    if (bytes < 1024) {
      return `${bytes} B`;
    }

    return `${(bytes / 1024).toFixed(1)} KB`;
  }
}
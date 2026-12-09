import {
  Component,
  EventEmitter,
  Input,
  Output
} from '@angular/core';

import { FileService } from '../../../core/services/file.service';
import { UploadedFile } from '../../../core/models/uploaded-file.model';

@Component({
  selector: 'app-file-upload',
  templateUrl: './file-upload.component.html',
  styleUrls: ['./file-upload.component.scss']
})
export class FileUploadComponent {
  @Input() disabled = false;
  @Output() fileUploaded =
    new EventEmitter<UploadedFile>();

  uploading = false;
  errorMessage = '';

  constructor(private fileService: FileService) { }

  onFileSelected(event: Event): void {

    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];

    if (!file || this.disabled || this.uploading) {
      return;
    }

    this.errorMessage = '';

    if (file.size > 1024 * 1024) {
      this.errorMessage = '文件大小不能超过 1MB。';
      input.value = '';
      return;
    }

    this.uploading = true;

    this.fileService.upload(file).subscribe({
      next: result => {
        this.fileUploaded.emit(result);
        this.uploading = false;
        input.value = '';
      },

      error: error => {
        this.errorMessage =
          error.error?.error ?? '文件上传失败，请重试。';

        this.uploading = false;
        input.value = '';
      }
    });
  }
}
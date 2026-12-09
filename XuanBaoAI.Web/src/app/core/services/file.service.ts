import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { UploadedFile } from '../models/uploaded-file.model';

@Injectable({
  providedIn: 'root'
})
export class FileService {

  private readonly apiUrl =
    'https://localhost:7081/api/file';

  constructor(private http: HttpClient) {}

  upload(file: File): Observable<UploadedFile> {

    const formData = new FormData();

    formData.append('file', file);

    return this.http.post<UploadedFile>(
      `${this.apiUrl}/upload`,
      formData
    );
  }
}
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { ModelResponse } from '../models/ai-response.model';

@Injectable({
  providedIn: 'root'
})
export class ModelService {

  private readonly apiUrl =
    'https://localhost:7081/api';

  constructor(private http: HttpClient) {}

  getModels(): Observable<ModelResponse> {

    return this.http.get<ModelResponse>(
      `${this.apiUrl}/Model`
    );
  }
}
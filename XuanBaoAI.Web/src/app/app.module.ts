import { NgModule } from '@angular/core';
import { BrowserModule } from '@angular/platform-browser';
import { HttpClientModule } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { AppRoutingModule } from './app-routing.module';
import { AppComponent } from './app.component';
import { MarkdownViewerComponent } from './features/markdown/markdown-viewer/markdown-viewer.component';
import { ChatInputComponent } from './features/chat/chat-input/chat-input.component';
import { ModelSelectorComponent } from './features/chat/model-selector/model-selector.component';
import { ChatSidebarComponent } from './features/chat/chat-sidebar/chat-sidebar.component';
import { ChatWindowComponent } from './features/chat/chat-window/chat-window.component';
import { ChatPageComponent } from './features/chat/chat-page/chat-page.component';
import { FileUploadComponent } from './features/files/file-upload/file-upload.component';
import { PetAvatarComponent } from './features/pet/components/pet-avatar/pet-avatar.component';

@NgModule({
  declarations: [
    AppComponent,
    MarkdownViewerComponent,
    ChatInputComponent,
    ModelSelectorComponent,
    ChatSidebarComponent,
    ChatWindowComponent,
    ChatPageComponent,
    FileUploadComponent
  ],
  imports: [
    BrowserModule,
    AppRoutingModule,
    HttpClientModule,
    FormsModule,
    PetAvatarComponent 
  ],
  providers: [],
  bootstrap: [AppComponent]
})
export class AppModule { }

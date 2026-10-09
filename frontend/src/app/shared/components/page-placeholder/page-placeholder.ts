import { Component, input } from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-page-placeholder',
  standalone: true,
  imports: [MatCardModule, MatIconModule, MatButtonModule, RouterLink],
  template: `
    <div class="max-w-3xl mx-auto py-8">
      <mat-card appearance="outlined" class="!bg-surface !border-outline-variant">
        <mat-card-header>
          <div mat-card-avatar class="flex items-center justify-center w-10 h-10 rounded-full bg-primary text-on-primary">
            <mat-icon>{{ icon() }}</mat-icon>
          </div>
          <mat-card-title class="!text-xl !font-bold text-on-surface">
            {{ title() }}
          </mat-card-title>
          <mat-card-subtitle class="text-on-surface-variant">
            {{ sprintIssue() }}
          </mat-card-subtitle>
        </mat-card-header>
        <mat-card-content class="pt-4">
          <p class="text-on-surface-variant text-base leading-relaxed">
            {{ description() }}
          </p>
          <div class="mt-4 p-4 rounded-lg bg-surface-container border border-outline-variant/50">
            <div class="flex items-start gap-3">
              <mat-icon class="text-secondary shrink-0">info</mat-icon>
              <div class="text-sm text-on-surface">
                <span class="font-semibold">Módulo em Desenvolvimento:</span>
                Esta tela receberá seus componentes reativos completos na issue respectiva do planejamento do projeto.
              </div>
            </div>
          </div>
        </mat-card-content>
        <mat-card-actions align="end" class="gap-2">
          <a mat-button routerLink="/dashboard">
            <mat-icon>arrow_back</mat-icon>
            Voltar ao Início
          </a>
        </mat-card-actions>
      </mat-card>
    </div>
  `,
})
export class PagePlaceholderComponent {
  readonly title = input.required<string>();
  readonly description = input.required<string>();
  readonly icon = input<string>('construction');
  readonly sprintIssue = input<string>('Paróquia em Rede');
}

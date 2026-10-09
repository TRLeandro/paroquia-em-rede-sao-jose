import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PageHeaderComponent } from '../page-header/page-header';

@Component({
  selector: 'app-page-placeholder',
  standalone: true,
  imports: [RouterLink, PageHeaderComponent],
  template: `
    <app-page-header [title]="title()" [subtitle]="description()" />
    <section class="panel p-5">
      <h2 class="text-title font-semibold text-ink">Módulo em desenvolvimento</h2>
      <p class="text-muted mt-2">Esta tela receberá suas funcionalidades nas próximas entregas.</p>
      <p class="text-caption text-muted mt-2">{{ sprintIssue() }}</p>
      <a routerLink="/dashboard" class="inline-flex items-center gap-2 mt-4 text-navy">
        <span class="icon i-arrow-left" aria-hidden="true"></span>Voltar ao painel geral
      </a>
    </section>
  `,
})
export class PagePlaceholderComponent {
  readonly title = input.required<string>();
  readonly description = input.required<string>();
  readonly icon = input<string>('construction');
  readonly sprintIssue = input<string>('Paróquia em Rede');
}

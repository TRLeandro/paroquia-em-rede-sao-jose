import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [RouterLink, PageHeaderComponent],
  template: `
    <app-page-header
      title="Painel geral"
      subtitle="Resumo das pastorais do Santuário Nossa Senhora de Fátima"
    >
      <a page-actions class="button-primary" routerLink="/membros"
        ><span class="icon i-users" aria-hidden="true"></span>Ver membros</a
      >
    </app-page-header>
    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
      @for (shortcut of shortcuts; track shortcut.route) {
        <section class="panel p-5 flex flex-col">
          <h2 class="text-title font-semibold text-ink flex items-center gap-2">
            <span [class]="'icon i-' + shortcut.icon" aria-hidden="true"></span>{{ shortcut.title }}
          </h2>
          <p class="text-body text-muted mt-3 mb-4">{{ shortcut.description }}</p>
          <a
            [routerLink]="shortcut.route"
            class="text-navy font-medium mt-auto inline-flex items-center gap-1 self-start"
            >Acessar<span class="icon i-chevron-right" aria-hidden="true"></span
          ></a>
        </section>
      }
    </div>
  `,
})
export class DashboardComponent {
  readonly shortcuts = [
    {
      title: 'Membros',
      icon: 'users',
      route: '/membros',
      description: 'Cadastros de coroinhas e acólitos, responsáveis e termos de consentimento.',
    },
    {
      title: 'Escalas',
      icon: 'list',
      route: '/escalas',
      description: 'Disponibilidades dos membros e organização das escalas litúrgicas.',
    },
    {
      title: 'Homologação',
      icon: 'shield',
      route: '/homologacao',
      description: 'Aprovação pastoral de novos voluntários e das escalas mensais.',
    },
    {
      title: 'Configurações',
      icon: 'settings',
      route: '/configuracoes',
      description: 'Perfis de acesso, horários de celebrações e parâmetros do sistema.',
    },
  ];
}

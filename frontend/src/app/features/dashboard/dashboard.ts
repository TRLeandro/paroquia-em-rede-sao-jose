import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [RouterLink, PageHeaderComponent],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css',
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

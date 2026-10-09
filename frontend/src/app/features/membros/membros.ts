import { Component } from '@angular/core';
import { PagePlaceholderComponent } from '../../shared/components/page-placeholder/page-placeholder';

@Component({
  selector: 'app-membros',
  standalone: true,
  imports: [PagePlaceholderComponent],
  template: `
    <app-page-placeholder
      title="Gestão de Membros por Pastoral"
      description="Cadastro completo de coroinhas e acólitos, vinculação de responsáveis legais e consentimento LGPD para menores de idade, filtros avançados e ações rápidas."
      icon="groups"
      sprintIssue="Issue #S1-FE-03 e #S1-FE-04"
    />
  `,
})
export class MembrosComponent {}

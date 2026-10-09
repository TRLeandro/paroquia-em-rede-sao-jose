import { Component } from '@angular/core';
import { PagePlaceholderComponent } from '../../shared/components/page-placeholder/page-placeholder';

@Component({
  selector: 'app-configuracoes',
  standalone: true,
  imports: [PagePlaceholderComponent],
  template: `
    <app-page-placeholder
      title="Configurações e Parâmetros"
      description="Gestão de usuários administrativos (Pároco, Coordenadores, Admin), grade de horários de celebrações e integração com gateway WhatsApp."
      icon="settings"
      sprintIssue="Sprint 1 (#S1-BE-02) e Sprint 2"
    />
  `,
})
export class ConfiguracoesComponent {}

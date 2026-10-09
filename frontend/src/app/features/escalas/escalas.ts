import { Component } from '@angular/core';
import { PagePlaceholderComponent } from '../../shared/components/page-placeholder/page-placeholder';

@Component({
  selector: 'app-escalas',
  standalone: true,
  imports: [PagePlaceholderComponent],
  template: `
    <app-page-placeholder
      title="Montagem de Escalas Litúrgicas"
      description="Acompanhamento do período de 5 dias de coleta de disponibilidade via Magic Link, consolidação automática de voluntários e alocação por missa."
      icon="calendar_month"
      sprintIssue="Sprint 3 — Issues #S3-FE-01 a #S3-FE-03"
    />
  `,
})
export class EscalasComponent {}

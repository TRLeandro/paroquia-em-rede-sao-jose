import { Component } from '@angular/core';
import { PagePlaceholderComponent } from '../../shared/components/page-placeholder/page-placeholder';

@Component({
  selector: 'app-homologacao',
  standalone: true,
  imports: [PagePlaceholderComponent],
  template: `
    <app-page-placeholder
      title="Homologação Pastoral e Escalas"
      description="Fluxo exclusivo do Pároco para aprovação formal de novos voluntários da paróquia e homologação final das escalas mensais antes da publicação."
      icon="verified"
      sprintIssue="Sprint 1 (#S1-FE-03) e Sprint 3 (#S3-FE-03)"
    />
  `,
})
export class HomologacaoComponent {}

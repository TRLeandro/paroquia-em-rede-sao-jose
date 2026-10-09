import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PageHeaderComponent } from '../page-header/page-header';

@Component({
  selector: 'app-page-placeholder',
  standalone: true,
  imports: [RouterLink, PageHeaderComponent],
  templateUrl: './page-placeholder.html',
  styleUrl: './page-placeholder.css',
})
export class PagePlaceholderComponent {
  readonly title = input.required<string>();
  readonly description = input.required<string>();
  readonly icon = input<string>('construction');
  readonly sprintIssue = input<string>('Paróquia em Rede');
}

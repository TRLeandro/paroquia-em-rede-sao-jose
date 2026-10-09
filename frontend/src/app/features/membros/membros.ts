import { Component } from '@angular/core';
import { PagePlaceholderComponent } from '../../shared/components/page-placeholder/page-placeholder';

@Component({
  selector: 'app-membros',
  standalone: true,
  imports: [PagePlaceholderComponent],
  templateUrl: './membros.html',
  styleUrl: './membros.css',
})
export class MembrosComponent {}

import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { PublicLinkPage } from '../mvp/public-link-page';
@Component({
  selector: 'app-disponibilidade',
  imports: [CommonModule],
  templateUrl: './disponibilidade.html',
  styleUrl: '../mvp/public-link-page.css',
})
export class DisponibilidadeComponent extends PublicLinkPage {
  override readonly isScience: boolean = false;
}

import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { PublicLinkPage } from '../mvp/public-link-page';
@Component({
  selector: 'app-ciencia',
  imports: [CommonModule],
  templateUrl: './ciencia.html',
  styleUrl: '../mvp/public-link-page.css',
})
export class CienciaComponent extends PublicLinkPage {
  override readonly isScience: boolean = true;
}

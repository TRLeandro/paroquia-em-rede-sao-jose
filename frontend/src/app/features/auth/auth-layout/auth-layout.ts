import { Component, inject } from '@angular/core';
import { InstituicaoService } from '../../../core/instituicao/instituicao.service';
@Component({
  selector: 'app-auth-layout',
  standalone: true,
  templateUrl: './auth-layout.html',
  styleUrl: './auth-layout.css',
})
export class AuthLayoutComponent {
  readonly instituicao = inject(InstituicaoService);
}

import { InatividadeService } from './core/auth/inatividade.service';
import { DialogoComponent } from './shared/components/dialogo/dialogo';
import { ConfirmacaoIdentidadeComponent } from './features/auth/seguranca/confirmacao-identidade';
import { Component, inject, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, DialogoComponent, ConfirmacaoIdentidadeComponent],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  readonly inatividade = inject(InatividadeService);
  readonly title = signal('Paróquia em Rede');
}

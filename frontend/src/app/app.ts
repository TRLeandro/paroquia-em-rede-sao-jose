import { InatividadeService } from './core/auth/inatividade.service';
import { InstituicaoService } from './core/instituicao/instituicao.service';
import { DialogoComponent } from './shared/components/dialogo/dialogo';
import { ConfirmacaoIdentidadeComponent } from './features/auth/seguranca/confirmacao-identidade';
import { Component, computed, inject } from '@angular/core';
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
  private readonly instituicao = inject(InstituicaoService);
  readonly title = computed(() => this.instituicao.sistemaNome() || 'Paróquia em Rede');
}

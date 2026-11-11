import { Injectable, signal } from '@angular/core';
import { AsyncSubject, Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class ConfirmacaoService {
  readonly aberta = signal(false);
  readonly geracao = signal(0);
  private pendente?: AsyncSubject<boolean>;
  readonly somenteSenha = signal(false);
  solicitar(somenteSenha = false): Observable<boolean> {
    if (!this.pendente) {
      this.somenteSenha.set(somenteSenha);
      this.geracao.update((v) => v + 1);
      this.pendente = new AsyncSubject<boolean>();
      this.aberta.set(true);
    }
    return this.pendente.asObservable();
  }
  concluir(confirmada: boolean) {
    this.geracao.update((v) => v + 1);
    const pendente = this.pendente;
    this.pendente = undefined;
    this.aberta.set(false);
    pendente?.next(confirmada);
    pendente?.complete();
  }
}

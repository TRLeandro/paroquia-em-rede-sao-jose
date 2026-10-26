import { ActivatedRoute } from '@angular/router';
import { Component, inject, signal } from '@angular/core';
import { GestaoCalendarioComponent } from './gestao-calendario';
import { ConsultaMissasComponent } from './consulta-missas';

@Component({
  selector: 'app-calendario',
  standalone: true,
  imports: [GestaoCalendarioComponent, ConsultaMissasComponent],
  templateUrl: './calendario.html',
  styleUrl: './calendario.css',
})
export class CalendarioComponent {
  private readonly consultaInicial =
    inject(ActivatedRoute).snapshot.queryParamMap.get('secao') === 'missas';
  readonly secao = signal<'gestao' | 'missas'>(this.consultaInicial ? 'missas' : 'gestao');
  readonly consultaAberta = signal(this.consultaInicial);

  abrirMissas() {
    this.consultaAberta.set(true);
    this.secao.set('missas');
  }
}

import { Component, signal } from '@angular/core';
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
  readonly secao = signal<'gestao' | 'missas'>('gestao');
  readonly consultaAberta = signal(false);

  abrirMissas() {
    this.consultaAberta.set(true);
    this.secao.set('missas');
  }
}

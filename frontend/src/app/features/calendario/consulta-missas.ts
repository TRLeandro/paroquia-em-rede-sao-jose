import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { hasRole, MANAGER_ROLES } from '../../core/auth/permissions';
import { Component, computed, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { catchError, combineLatest, map, of, startWith, switchMap } from 'rxjs';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header';
import { MissaService } from '../../core/services/missa.service';
import {
  agruparPorSemana,
  dataLocal,
  DIAS_SEMANA,
  intervaloDoMes,
  Mes,
  MESES,
  mesDe,
  MissaVista,
  montarGrade,
  prepararMissas,
  somarMes,
} from './calendario-grade';

type Modo = 'grade' | 'lista';
type Carga =
  | { estado: 'carregando' }
  | { estado: 'ok'; missas: MissaVista[] }
  | { estado: 'erro'; mensagem: string };
const MODO_KEY = 'calendario.modo';

function modoSalvo(): Modo {
  try {
    return localStorage.getItem(MODO_KEY) === 'lista' ? 'lista' : 'grade';
  } catch {
    return 'grade';
  }
}

@Component({
  selector: 'app-consulta-missas',
  standalone: true,
  imports: [PageHeaderComponent, RouterLink],
  templateUrl: './consulta-missas.html',
  styleUrl: './consulta-missas.css',
})
export class ConsultaMissasComponent {
  readonly service = inject(MissaService);
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute, { optional: true });
  private readonly dataInicial = this.route?.snapshot.queryParamMap.get('data');
  private readonly consultaInicial =
    this.dataInicial && /^\d{4}-(0[1-9]|1[0-2])-\d{2}$/.test(this.dataInicial)
      ? this.dataInicial
      : null;
  readonly podeGerenciar = computed(() => hasRole(this.auth.currentUser(), MANAGER_ROLES));
  readonly diasSemana = DIAS_SEMANA;
  readonly hoje = dataLocal(new Date()).data;
  readonly mes = signal<Mes>(mesDe(this.consultaInicial ?? this.hoje));
  readonly modo = signal<Modo>(modoSalvo());
  readonly selecionadaId = signal<number | null>(
    Number(this.route?.snapshot.queryParamMap.get('missa')) || null,
  );
  private readonly recarga = signal(0);

  private readonly carga = signal<Carga>({ estado: 'carregando' });
  readonly carregando = computed(() => this.carga().estado === 'carregando');
  readonly erro = computed(() => {
    const c = this.carga();
    return c.estado === 'erro' ? c.mensagem : '';
  });
  readonly missas = computed(() => {
    const c = this.carga();
    return c.estado === 'ok' ? c.missas : [];
  });
  readonly celulas = computed(() => montarGrade(this.mes(), this.missas(), this.hoje));
  readonly semanas = computed(() => agruparPorSemana(this.mes(), this.missas()));
  readonly totalPostos = computed(() => this.missas().reduce((a, m) => a + m.postos, 0));
  readonly totalSolenes = computed(() => this.missas().filter((m) => m.is_solene).length);
  readonly horariosPico = computed(() => [
    ...new Set(
      this.missas()
        .filter((m) => m.pico)
        .map((m) => m.hora),
    ),
  ]);
  readonly selecionada = computed(
    () => this.missas().find((m) => m.id === this.selecionadaId()) ?? null,
  );
  readonly nomeMes = computed(() => MESES[this.mes().mes - 1]);
  readonly rotuloMes = computed(() => {
    const nome = this.nomeMes();
    return `${nome[0].toUpperCase()}${nome.slice(1)} ${this.mes().ano}`;
  });
  readonly ehMesAtual = computed(() => {
    const atual = mesDe(this.hoje);
    return atual.ano === this.mes().ano && atual.mes === this.mes().mes;
  });
  readonly subtitulo = computed(() => {
    const n = this.missas().length;
    if (this.carga().estado !== 'ok') return 'Celebrações do mês e postos necessários por pastoral';
    return n
      ? `${n} ${n === 1 ? 'celebração' : 'celebrações'} · ${this.totalPostos()} postos para Coroinhas e Acólitos`
      : 'Nenhuma celebração cadastrada para este mês';
  });

  constructor() {
    // switchMap cancela a requisição do mês anterior: navegar rápido não mostra dados trocados.
    combineLatest([toObservable(this.mes), toObservable(this.recarga)])
      .pipe(
        switchMap(([mes]) =>
          this.service.listar(intervaloDoMes(mes)).pipe(
            map((missas): Carga => ({ estado: 'ok', missas: prepararMissas(missas) })),
            catchError((error: unknown) =>
              of<Carga>({
                estado: 'erro',
                mensagem:
                  error instanceof HttpErrorResponse && [404, 501].includes(error.status)
                    ? 'A grade de missas está indisponível no momento. Tente novamente mais tarde.'
                    : 'Não foi possível carregar as missas do mês. Tente novamente.',
              }),
            ),
            startWith<Carga>({ estado: 'carregando' }),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((carga) => this.carga.set(carga));
  }

  mudarMes(delta: number) {
    this.selecionadaId.set(null);
    this.mes.update((m) => somarMes(m, delta));
  }
  irParaMesAtual() {
    this.selecionadaId.set(null);
    this.mes.set(mesDe(this.hoje));
  }
  recarregar() {
    this.recarga.update((n) => n + 1);
  }
  definirModo(modo: Modo) {
    this.modo.set(modo);
    try {
      localStorage.setItem(MODO_KEY, modo);
    } catch {
      // Preferência apenas local; a tela funciona sem armazenamento.
    }
  }
  selecionar(m: MissaVista) {
    this.selecionadaId.update((id) => (id === m.id ? null : m.id));
  }
  descricaoVagas(m: MissaVista) {
    return `${m.vagas.coroinhas} coroinhas · ${m.vagas.acolitos} acólitos`;
  }
  rotuloSlot(m: MissaVista) {
    return [
      `${m.hora}, ${m.titulo}`,
      m.is_solene ? 'solenidade' : '',
      m.esporadica ? 'missa esporádica, fora do calendário' : '',
      m.pico ? 'horário de pico' : '',
      `${m.postos} postos: ${this.descricaoVagas(m)}`,
    ]
      .filter(Boolean)
      .join(', ');
  }
  dataPorExtenso(m: MissaVista) {
    return `${DIAS_SEMANA[m.diaSemana]}, ${m.dia} de ${MESES[Number(m.data.slice(5, 7)) - 1]}`;
  }
  ocupacao(m: MissaVista) {
    return m.postos ? Math.min(100, Math.round((m.total_escalados / m.postos) * 100)) : 0;
  }
}

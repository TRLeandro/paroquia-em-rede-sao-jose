import { A11yModule } from '@angular/cdk/a11y';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  catchError,
  distinctUntilChanged,
  firstValueFrom,
  map,
  Observable,
  of,
  startWith,
  switchMap,
} from 'rxjs';
import { AuthService, SessionChangedError } from '../../core/auth/auth.service';
import { hasRole, MANAGER_ROLES } from '../../core/auth/permissions';
import { CalendarioLiturgicoDTO } from '../../core/models/calendario.model';
import {
  CandidatoMissa,
  MissaDetalhe,
  MissaEscrita,
  PastoralMissa,
  ResultadoConvocacao,
} from '../../core/models/missa.model';
import { CalendarioService } from '../../core/services/calendario.service';
import { MissaService } from '../../core/services/missa.service';
import { instanteMissa, validarMissa } from '../../core/services/missa-regras';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header';
import { dataLocal } from '../calendario/calendario-grade';

class PaginaAlteradaError extends Error {}

@Component({
  selector: 'app-missa-ultima-hora',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, A11yModule, PageHeaderComponent],
  templateUrl: './missa-ultima-hora.html',
  styleUrl: './missa-ultima-hora.css',
})
export class MissaUltimaHoraComponent {
  readonly service = inject(MissaService);
  private readonly calendarios = inject(CalendarioService);
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  readonly permitido = computed(() => hasRole(this.auth.currentUser(), MANAGER_ROLES));
  private paginaVersao = 0;
  readonly rotaInvalida = signal(false);
  readonly id = signal<number | null>(null);
  readonly detalhe = signal<MissaDetalhe | null>(null);
  readonly carregando = signal(false);
  readonly ocupado = signal(false);
  readonly erro = signal('');
  readonly aviso = signal('');
  readonly erros = signal<Record<string, string>>({});
  readonly confirmarExclusao = signal(false);
  readonly resultado = signal<ResultadoConvocacao | null>(null);
  readonly envioIncerto = signal(false);
  readonly busca = signal('');
  readonly selecionados = signal<number[]>([]);
  readonly mensagem = signal<string | null>(null);
  readonly recargaCandidatos = signal(0);
  readonly incrementar = (n: number) => n + 1;
  readonly form = new FormGroup({
    titulo: new FormControl('', { nonNullable: true }),
    data: new FormControl('', { nonNullable: true }),
    horario: new FormControl('', { nonNullable: true }),
    is_solene: new FormControl(false, { nonNullable: true }),
    vagas_coroinhas: new FormControl(2, { nonNullable: true }),
    vagas_acolitos: new FormControl(2, { nonNullable: true }),
  });
  readonly valores = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });
  readonly recargaCalendario = signal(0);
  private readonly consultaMes = computed(() => ({
    mes: this.mes(),
    recarga: this.recargaCalendario(),
  }));
  private readonly mes = computed(() => (this.valores().data ?? '').slice(0, 7));
  readonly estadoCalendario = toSignal(
    toObservable(this.consultaMes).pipe(
      distinctUntilChanged((a, b) => a.mes === b.mes && a.recarga === b.recarga),
      switchMap(({ mes }) =>
        /^\d{4}-\d{2}$/.test(mes)
          ? this.calendarios.listar(Number(mes.slice(0, 4))).pipe(
              map((cs) => ({
                carregando: false,
                calendario:
                  cs.find((c) => c.mes === Number(mes.slice(5)) && c.status !== 'CANCELADO') ??
                  null,
                erro: '',
              })),
              catchError(() =>
                of({
                  carregando: false,
                  calendario: null,
                  erro: 'Não foi possível consultar o calendário. Altere a data ou tente novamente.',
                }),
              ),
              startWith({ carregando: true, calendario: null, erro: '' }),
            )
          : of({ carregando: false, calendario: null, erro: '' }),
      ),
    ),
    {
      initialValue: {
        carregando: false,
        calendario: null as CalendarioLiturgicoDTO | null,
        erro: '',
      },
    },
  );
  readonly dados = computed<MissaEscrita>(() => {
    const f = this.valores();
    return {
      titulo: f.titulo ?? '',
      data_hora: instanteMissa(f.data ?? '', f.horario ?? '') ?? '',
      calendario_id: this.estadoCalendario().calendario?.id ?? 0,
      is_solene: !!f.is_solene,
      vagas_coroinhas: Number(f.vagas_coroinhas ?? NaN),
      vagas_acolitos: Number(f.vagas_acolitos ?? NaN),
      esporadica: this.detalhe()?.esporadica ?? true,
    };
  });
  readonly alterado = computed(() => {
    const d = this.detalhe();
    if (!d) return true;
    const f = this.dados();
    return (
      f.titulo !== d.titulo ||
      Date.parse(f.data_hora) !== Date.parse(d.data_hora) ||
      f.is_solene !== d.is_solene ||
      f.vagas_coroinhas !== d.vagas_coroinhas ||
      f.vagas_acolitos !== d.vagas_acolitos
    );
  });
  private readonly contexto = computed(() => ({
    data_hora: this.dados().data_hora,
    missa_id: this.id() ?? undefined,
    recarga: this.recargaCandidatos(),
  }));
  private ultimoHorario = '';
  readonly estadoCandidatos = toSignal(
    toObservable(this.contexto).pipe(
      distinctUntilChanged(
        (a, b) =>
          a.data_hora === b.data_hora && a.missa_id === b.missa_id && a.recarga === b.recarga,
      ),
      switchMap((c) => {
        if (c.data_hora !== this.ultimoHorario) {
          this.selecionados.set([]);
          this.ultimoHorario = c.data_hora;
        }
        if (!c.data_hora || !this.service.capacidades.candidatos)
          return of({ carregando: false, membros: [] as CandidatoMissa[], erro: '' });
        return this.service.candidatos(c).pipe(
          map((membros) => ({ carregando: false, membros, erro: '' })),
          catchError((e) =>
            of({ carregando: false, membros: [] as CandidatoMissa[], erro: this.textoErro(e) }),
          ),
          startWith({ carregando: true, membros: [] as CandidatoMissa[], erro: '' }),
        );
      }),
    ),
    { initialValue: { carregando: false, membros: [] as CandidatoMissa[], erro: '' } },
  );
  readonly candidatos = computed(() =>
    this.estadoCandidatos().membros.filter((c) =>
      c.nome.toLocaleLowerCase('pt-BR').includes(this.busca().trim().toLocaleLowerCase('pt-BR')),
    ),
  );
  readonly total = computed(() => this.dados().vagas_coroinhas + this.dados().vagas_acolitos);
  readonly mensagemPadrao = computed(() => {
    const f = this.valores();
    return `Urgente: convocação para ${f.titulo || 'missa de última hora'}, em ${f.data || 'data a definir'} às ${f.horario || 'horário a definir'}.`;
  });
  readonly podeGravar = computed(
    () =>
      this.permitido() &&
      !this.rotaInvalida() &&
      this.service.capacidades.gestao &&
      !this.ocupado() &&
      !this.carregando() &&
      !this.estadoCalendario().carregando &&
      (!this.id() || !!this.detalhe()),
  );
  readonly selecaoValida = computed(() => {
    const cs = this.estadoCandidatos().membros;
    return (
      this.selecionados().every((id) => cs.some((c) => c.membro_id === id && c.elegivel)) &&
      (['coroinhas', 'acolitos'] as const).every(
        (p) => this.quantidadeSelecionada(p) <= this.restantes(p),
      )
    );
  });
  readonly podeConvocar = computed(
    () =>
      this.podeGravar() &&
      this.service.capacidades.convocacao &&
      this.dados().esporadica &&
      !this.estadoCandidatos().carregando &&
      !this.estadoCandidatos().erro &&
      this.selecionados().length > 0 &&
      this.selecaoValida() &&
      !this.envioIncerto() &&
      (!this.id() || !this.alterado()) &&
      Date.parse(this.dados().data_hora) > Date.now(),
  );
  readonly motivoExclusao = computed(() => {
    const d = this.detalhe();
    return !d
      ? ''
      : Date.parse(d.data_hora) <= Date.now()
        ? 'Missas realizadas permanecem no histórico.'
        : d.escalados.length
          ? 'A exclusão está bloqueada porque há membros escalados.'
          : '';
  });

  constructor() {
    this.route.paramMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      const id = params.get('id');
      // A navegação após criar atualiza a URL sem reiniciar a operação em andamento.
      if (id && this.id() === Number(id)) return;
      this.paginaVersao++;
      this.detalhe.set(null);
      this.resultado.set(null);
      this.selecionados.set([]);
      this.mensagem.set(null);
      this.erros.set({});
      this.aviso.set('');
      this.erro.set('');
      this.envioIncerto.set(false);
      this.form.reset({
        titulo: '',
        data: '',
        horario: '',
        is_solene: false,
        vagas_coroinhas: 2,
        vagas_acolitos: 2,
      });
      this.rotaInvalida.set(!!id && (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id))));
      this.id.set(id ? Number(id) : null);
      if (this.rotaInvalida()) {
        this.erro.set('Identificador de missa inválido.');
      } else if (id) void this.carregar();
    });
  }
  private async aguardar<T>(operacao: Observable<T>) {
    const versao = this.paginaVersao;
    const resultado = await firstValueFrom(operacao.pipe(takeUntilDestroyed(this.destroyRef)));
    if (this.destroyRef.destroyed || versao !== this.paginaVersao) throw new PaginaAlteradaError();
    return resultado;
  }
  async carregar() {
    if (!this.id() || !this.service.capacidades.detalhe) return;
    const versao = this.paginaVersao;
    this.carregando.set(true);
    this.erro.set('');
    try {
      this.preencher(await this.aguardar(this.service.obter(this.id()!)));
    } catch (e) {
      this.falhar(e);
    } finally {
      if (versao === this.paginaVersao) this.carregando.set(false);
    }
  }
  private preencher(d: MissaDetalhe) {
    this.detalhe.set(d);
    const local = dataLocal(d.data_hora);
    this.form.reset({
      titulo: d.titulo,
      data: local.data,
      horario: local.hora,
      is_solene: d.is_solene,
      vagas_coroinhas: d.vagas_coroinhas,
      vagas_acolitos: d.vagas_acolitos,
    });
  }
  restantes(pastoral: PastoralMissa) {
    return Math.max(
      0,
      this.dados()[`vagas_${pastoral}`] -
        (this.detalhe()?.escalados.filter((e) => e.pastoral === pastoral).length ?? 0),
    );
  }
  quantidadeSelecionada(pastoral: PastoralMissa) {
    return this.estadoCandidatos().membros.filter(
      (c) => c.pastoral === pastoral && this.selecionados().includes(c.membro_id),
    ).length;
  }
  bloqueado(c: CandidatoMissa) {
    return (
      this.ocupado() ||
      !c.elegivel ||
      (!this.selecionados().includes(c.membro_id) &&
        this.quantidadeSelecionada(c.pastoral) >= this.restantes(c.pastoral))
    );
  }
  selecionar(c: CandidatoMissa) {
    if (this.bloqueado(c)) return;
    this.selecionados.update((ids) =>
      ids.includes(c.membro_id) ? ids.filter((id) => id !== c.membro_id) : [...ids, c.membro_id],
    );
  }
  private validacao() {
    const erros = validarMissa(this.dados());
    if (this.estadoCalendario().erro) erros['calendario_id'] = this.estadoCalendario().erro;
    const anterior = this.detalhe();
    if (
      anterior?.escala_publicada &&
      Date.parse(anterior.data_hora) !== Date.parse(this.dados().data_hora)
    )
      erros['data_hora'] =
        'Alterar o horário exige notificar a escala publicada. Operação ainda indisponível.';
    for (const p of ['coroinhas', 'acolitos'] as const) {
      const ocupados = anterior?.escalados.filter((e) => e.pastoral === p).length ?? 0;
      if (this.dados()[`vagas_${p}`] < ocupados)
        erros[`vagas_${p}`] = 'A quantidade não pode ser menor que a ocupação.';
      if (
        anterior?.escala_publicada &&
        anterior.escalados.length &&
        this.dados()[`vagas_${p}`] !== anterior[`vagas_${p}`]
      )
        erros[`vagas_${p}`] =
          'A alteração exige notificar os escalados. Operação ainda indisponível.';
    }
    this.erros.set(erros);
    this.form.markAllAsTouched();
    return Object.keys(erros).length === 0;
  }
  async salvar(convocar = false) {
    if (!this.podeGravar() || !this.validacao() || (convocar && !this.podeConvocar())) return;
    const ids = [...this.selecionados()];
    this.ocupado.set(true);
    this.erro.set('');
    this.aviso.set('');
    try {
      if (!this.id()) {
        const criada = await this.aguardar(this.service.criar(this.dados()));
        this.id.set(criada.id);
        // Preserva formulário/seleção e o ID mesmo se a próxima etapa falhar.
        await this.router.navigate(['/missa-ultima-hora', criada.id], { replaceUrl: true });
      } else await this.aguardar(this.service.atualizar(this.id()!, this.dados()));
      this.preencher(await this.aguardar(this.service.obter(this.id()!)));
      this.aviso.set('Missa salva com sucesso.');
      if (convocar) await this.enviar(ids);
    } catch (e) {
      this.falhar(e);
    } finally {
      this.ocupado.set(false);
    }
  }
  async convocar() {
    if (!this.podeConvocar() || !this.validacao() || !this.id()) return;
    this.ocupado.set(true);
    this.erro.set('');
    try {
      await this.enviar([...this.selecionados()]);
    } catch (e) {
      this.falhar(e);
    } finally {
      this.ocupado.set(false);
    }
  }
  private async enviar(ids: number[]) {
    try {
      const resultado = await this.aguardar(
        this.service.convocar(this.id()!, {
          membros_ids: ids,
          mensagem_personalizada: this.mensagem() ?? this.mensagemPadrao(),
        }),
      );
      this.resultado.set(resultado);
      this.selecionados.set(
        this.selecionados().filter((id) => !resultado.convocados.some((c) => c.membro_id === id)),
      );
    } catch (e) {
      if (e instanceof HttpErrorResponse && (e.status === 0 || e.status >= 500))
        this.envioIncerto.set(true);
      throw e;
    } finally {
      this.recargaCandidatos.update((n) => n + 1);
    }
    this.preencher(await this.aguardar(this.service.obter(this.id()!)));
  }
  async excluir() {
    if (!this.podeGravar() || !this.confirmarExclusao() || this.motivoExclusao() || !this.id())
      return;
    this.ocupado.set(true);
    this.erro.set('');
    try {
      await this.aguardar(this.service.excluir(this.id()!));
      await this.router.navigate(['/calendario'], {
        queryParams: { secao: 'missas', data: this.valores().data },
      });
    } catch (e) {
      this.falhar(e);
      this.confirmarExclusao.set(false);
    } finally {
      this.ocupado.set(false);
    }
  }
  statusEnvio(status: string) {
    return status === 'ENVIADO'
      ? 'Envio registrado'
      : ['PENDENTE', 'PENDENTE_ENTREGA', 'AGENDADO'].includes(status)
        ? 'Pendente de envio'
        : ['FALHA', 'ERRO', 'FALHOU'].includes(status)
          ? 'Falha no envio'
          : `Situação: ${status}`;
  }
  private textoErro(e: unknown) {
    if (e instanceof HttpErrorResponse) {
      if (e.status === 403) return 'Você não possui permissão para esta operação.';
      if (e.status === 404)
        return 'Missa ou membro não encontrado. Volte à consulta para atualizar os dados.';
      if (e.status === 501) return 'Esta operação ainda não está disponível na API.';
      if (e.status === 0 || e.status >= 500)
        return 'Não foi possível confirmar a operação. Verifique a situação antes de repetir.';
      if (typeof e.error?.detail === 'string') return e.error.detail;
      if (e.status === 409) return 'Os dados mudaram ou há conflito de vagas. Atualize a seleção.';
    }
    return 'Não foi possível concluir a operação. Tente novamente.';
  }
  private falhar(e: unknown) {
    if (
      e instanceof SessionChangedError ||
      e instanceof PaginaAlteradaError ||
      this.destroyRef.destroyed
    )
      return;
    if (
      e instanceof HttpErrorResponse &&
      e.status === 400 &&
      e.error &&
      typeof e.error === 'object'
    ) {
      const campos: Record<string, string> = {};
      for (const key of [
        'titulo',
        'data_hora',
        'calendario_id',
        'vagas_coroinhas',
        'vagas_acolitos',
      ]) {
        const valor = e.error[key];
        if (valor) campos[key] = Array.isArray(valor) ? String(valor[0]) : String(valor);
      }
      this.erros.set(campos);
    }
    this.erro.set(this.textoErro(e));
  }
}

import { CommonModule, ViewportScroller } from '@angular/common';
import { Component, OnInit, afterNextRender, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { BehaviorSubject, catchError, combineLatest, defer, finalize, of, switchMap } from 'rxjs';
import { MembroDetalhe, MembroItem } from '../../../core/models/membro.model';
import { MembroAcoes } from '../membro-acoes';
import { MembroDialogosComponent } from '../membro-dialogos';
import { InfoDialogoComponent } from '../../../shared/components/info-dialogo/info-dialogo';
import {
  copiarTextoAreaTransferencia,
  urlWhatsappSegura,
} from '../../../shared/utils/whatsapp-manual';
import { telefoneFormatado } from '../../../core/services/membro-data';
import { FuncaoExercida, FuncaoPastoral } from '../../../core/models/calendario.model';
import { CALENDARIO_API } from '../../../core/services/calendario-api';
@Component({
  selector: 'app-perfil-membro',
  standalone: true,
  imports: [CommonModule, RouterLink, MembroDialogosComponent, InfoDialogoComponent],
  templateUrl: './perfil-membro.html',
  styleUrl: './perfil-membro.css',
})
export class PerfilMembroComponent extends MembroAcoes implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly viewport = inject(ViewportScroller);
  private readonly mvpApi = inject(CALENDARIO_API);
  /** Vezes que serviu em cada função; null enquanto carrega ou se falhar. */
  readonly funcoes = signal<FuncaoExercida[] | null>(null);
  /** Funções de todas as pastorais, para mostrar o nome das habilidades. */
  private readonly todasFuncoes = signal<FuncaoPastoral[]>([]);
  /** Funções da pastoral do membro: as opções ao editar as habilidades. */
  readonly funcoesDaPastoral = computed(() =>
    this.todasFuncoes().filter((f) => f.pastoral_id === this.perfil()?.pastoral.id),
  );
  podeEditarHabilidades() {
    const m = this.perfil();
    return !!m && !m.anonimizado && this.pode('membros.editar', m.pastoral.id);
  }
  /**
   * Uma linha por função da pastoral (caixinha de habilidade + histórico) e, no fim,
   * o que ele serviu fora delas: "Sem função" e funções arquivadas.
   */
  readonly linhasFuncoes = computed(() => {
    const stats = this.funcoes() ?? [];
    const ids = this.perfil()?.habilidades ?? [];
    const daPastoral = this.funcoesDaPastoral().map((f) => {
      const st = stats.find((x) => x.funcao === f.nome);
      return {
        chave: 'f' + f.id,
        id: f.id as number | null,
        nome: f.nome,
        habil: ids.includes(f.id),
        servidas: st?.servidas ?? 0,
        agendadas: st?.agendadas ?? 0,
        ultima: st?.ultima ?? null,
      };
    });
    const nomes = new Set(daPastoral.map((l) => l.nome));
    const outras = stats
      .filter((x) => !nomes.has(x.funcao))
      .map((x) => ({
        chave: 'x' + x.funcao,
        id: null as number | null,
        nome: x.funcao,
        habil: false,
        servidas: x.servidas,
        agendadas: x.agendadas,
        ultima: x.ultima,
      }));
    return [...daPastoral, ...outras];
  });
  /** Função em que mais serviu (fora "Sem função"). */
  readonly maisUsada = computed(
    () =>
      (this.funcoes() ?? [])
        .filter((f) => f.funcao !== 'Sem função' && f.servidas > 0)
        .sort((a, b) => b.servidas - a.servidas)[0] ?? null,
  );
  readonly proxima = computed(
    () =>
      (this.funcoes() ?? [])
        .map((f) => f.proxima)
        .filter((d): d is string => !!d)
        .sort()[0] ?? null,
  );
  readonly ultimaVez = computed(
    () =>
      (this.funcoes() ?? [])
        .map((f) => f.ultima)
        .filter((d): d is string => !!d)
        .sort()
        .at(-1) ?? null,
  );
  haQuanto() {
    const u = this.ultimaVez();
    if (!u) return 'Nunca serviu';
    const dias = Math.floor((Date.now() - new Date(u).getTime()) / 86400000);
    return dias <= 0 ? 'Hoje' : dias === 1 ? 'Há 1 dia' : `Há ${dias} dias`;
  }
  /** Vezes servindo na função para ficar 100% apto (barra completa e dourada). */
  readonly limiteApto = 10;
  readonly infoHabilidades = signal(false);
  readonly enviandoLinkLgpd = signal(false);
  podeEnviarLinkLgpd(membro: MembroDetalhe): boolean {
    return (
      this.authService.usuario()?.whatsapp_modo === 'manual' &&
      !membro.data_consentimento_lgpd &&
      !membro.anonimizado &&
      membro.ativo === true &&
      membro.status_aprovacao === 'APROVADO' &&
      this.pode('lgpd.reenviar', membro.pastoral.id)
    );
  }
  enviarLinkLgpd(membro: MembroDetalhe): void {
    if (this.enviandoLinkLgpd() || !this.podeEnviarLinkLgpd(membro)) return;
    this.enviandoLinkLgpd.set(true);
    this.mvpApi
      .linkLgpdMembro(membro.id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.enviandoLinkLgpd.set(false)),
      )
      .subscribe({
        next: (item) => {
          if (item.sem_telefone) {
            void copiarTextoAreaTransferencia(item.link).then((ok) => {
              if (ok) {
                this.toastService.info(
                  'Sem telefone cadastrado. Link LGPD copiado para a área de transferência.',
                );
              } else {
                this.toastService.error(
                  'Sem telefone cadastrado e não foi possível copiar o link automaticamente.',
                );
              }
            });
            return;
          }
          const urlSegura = urlWhatsappSegura(item.wa_url);
          if (!urlSegura) {
            this.toastService.error('Não foi possível abrir o link do WhatsApp com segurança.');
            return;
          }
          window.open(urlSegura, '_blank', 'noopener,noreferrer');
          const destino = item.para_responsavel ? item.destinatario_nome : item.nome;
          this.toastService.success(`Conversa aberta no WhatsApp para ${destino}.`);
        },
        error: (err: { error?: { detail?: string } }) => {
          this.toastService.error(
            err?.error?.detail ?? 'Não foi possível gerar o link LGPD. Tente novamente.',
          );
        },
      });
  }
  usoPct(servidas: number) {
    return Math.min(100, Math.round((100 * servidas) / this.limiteApto));
  }
  apto(servidas: number) {
    return servidas >= this.limiteApto;
  }
  alternarHabilidade(id: number) {
    const atual = this.perfil()?.habilidades ?? [];
    this.salvarHabilidades(atual.includes(id) ? atual.filter((x) => x !== id) : [...atual, id]);
  }
  /**
   * Atualiza a tela na hora (sem travar a caixinha, que fazia piscar) e grava por trás.
   * Se o servidor recusar, volta ao que estava.
   */
  salvarHabilidades(habilidades: number[]) {
    const m = this.perfil();
    if (!m) return;
    const antes = m.habilidades ?? [];
    this.perfil.set({ ...m, habilidades });
    this.membroService
      .salvarHabilidades(m.id, habilidades)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        error: () => {
          const atual = this.perfil();
          if (atual) this.perfil.set({ ...atual, habilidades: antes });
          this.toastService.error('Não foi possível salvar as habilidades.');
        },
      });
  }
  readonly totalServidas = computed(() =>
    (this.funcoes() ?? []).reduce((n, f) => n + f.servidas, 0),
  );
  readonly totalAgendadas = computed(() =>
    (this.funcoes() ?? []).reduce((n, f) => n + f.agendadas, 0),
  );
  constructor() {
    super();
    afterNextRender(() => this.viewport.scrollToPosition([0, 0]));
  }
  private readonly recarregar = new BehaviorSubject<void>(undefined);
  readonly perfil = signal<MembroDetalhe | null>(null);
  readonly carregando = signal(false);
  readonly erro = signal('');
  readonly resumo = computed<MembroItem | null>(() => {
    const m = this.perfil();
    if (!m || !m.status_aprovacao || typeof m.ativo !== 'boolean') return null;
    return {
      id: m.id,
      nome: m.nome,
      idade: this.membroService.calcularIdade(m.data_nascimento),
      telefone: m.telefone ?? '',
      pastoral: m.pastoral.nome,
      pastoral_id: m.pastoral.id,
      responsavel: m.responsavel ?? null,
      status_aprovacao: m.status_aprovacao,
      ativo: m.ativo,
      anonimizar_em: m.anonimizar_em ?? null,
      anonimizado: m.anonimizado ?? false,
    };
  });
  ngOnInit(): void {
    this.mvpApi
      .funcoesEscolha?.()
      ?.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ next: (f) => this.todasFuncoes.set(f), error: () => undefined });
    combineLatest([this.route.paramMap, this.recarregar])
      .pipe(
        switchMap(([params]) =>
          defer(() => {
            this.perfil.set(null);
            this.erro.set('');
            this.carregando.set(true);
            const id = params.get('id');
            if (!id || !/^[1-9]\d*$/.test(id)) {
              this.erro.set('Membro não encontrado.');
              this.carregando.set(false);
              return of(null);
            }
            return this.membroService.obterPorId(Number(id)).pipe(
              catchError((error) => {
                this.erro.set(
                  error.status === 403
                    ? 'Você não tem permissão para visualizar este membro.'
                    : error.status === 404
                      ? 'Membro não encontrado.'
                      : 'Não foi possível carregar o perfil. Tente novamente.',
                );
                return of(null);
              }),
              finalize(() => this.carregando.set(false)),
            );
          }),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((m) => {
        this.perfil.set(m);
        this.funcoes.set(null);
        if (m)
          this.mvpApi
            .funcoesMembro(m.id)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({ next: (f) => this.funcoes.set(f), error: () => this.funcoes.set([]) });
      });
  }
  idade(m: MembroDetalhe): number | null {
    return this.membroService.calcularIdade(m.data_nascimento);
  }
  telefone(t: string | null | undefined): string {
    return telefoneFormatado(t);
  }
  funcao(pastoral: string): string {
    const mapa: Record<string, string> = {
      Coroinhas: 'Coroinha',
      Acólitos: 'Acólito',
    };
    return mapa[pastoral] ?? 'Membro';
  }
  situacao(m: MembroDetalhe): string {
    if (m.status_aprovacao === 'PENDENTE') return 'Aguardando homologação';
    if (m.status_aprovacao === 'RECUSADO') return 'Recusado';
    if (m.anonimizado) return 'Dados anonimizados';
    if (m.anonimizar_em) return 'Desligado · anonimização agendada';
    return m.ativo ? 'Ativo · escalável' : 'Inativo';
  }
  tentarNovamente(): void {
    this.recarregar.next();
  }
  protected override aposAlterarSituacao(): void {
    this.recarregar.next();
  }
}

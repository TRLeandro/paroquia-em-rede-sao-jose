import { statusLabel } from '../../shared/status-label';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { pode } from '../../core/auth/permissions';
import { AuthService } from '../../core/auth/auth.service';
import { PastoralItem } from '../../core/models/membro.model';
import { CALENDARIO_API } from '../../core/services/calendario-api';
import { Dashboard, EscalaMes, MissaEscala } from '../../core/models/calendario.model';
import { MembroService } from '../../core/services/membro.service';
import { NotificacoesService } from '../../core/notificacoes/notificacoes.service';
@Component({
  selector: 'app-dashboard',
  imports: [RouterLink, CommonModule],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css',
})
export class DashboardComponent implements OnInit {
  readonly statusLabel = statusLabel;
  private readonly auth = inject(AuthService);
  private readonly api = inject(CALENDARIO_API);
  readonly pastorals = signal<PastoralItem[]>([]);
  readonly pastoral = signal(0);
  readonly global = computed(() => pode(this.auth.currentUser(), 'painel.consultar'));
  async filterPastoral(id: number) {
    if (this.loading()) return;
    this.pastoral.set(id);
    await this.load();
  }
  readonly name = computed(() => this.auth.currentUser()?.nome_completo);
  readonly upcoming = signal<MissaEscala[]>([]);
  readonly upcomingError = signal('');
  readonly upcomingLoading = signal(false);
  private readonly membros = inject(MembroService);
  /** Mesma lista do sino da barra lateral. */
  readonly avisos = inject(NotificacoesService);
  readonly mes = signal<EscalaMes | null>(null);
  readonly monthName = new Date().toLocaleDateString('pt-BR', { month: 'long' });
  readonly pendentes = computed(() => this.membros.pendentes().length);
  readonly step = computed(() => {
    const s = this.data()?.status_escala;
    return s === 'PUBLICADA' ? 4 : s === 'AGUARDANDO_APROVACAO' ? 3 : s === 'EM_MONTAGEM' ? 1 : 0;
  });
  readonly prazo = computed(() => {
    const fim = this.mes()?.fim_coleta;
    return fim
      ? new Date(fim).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
      : '';
  });
  readonly cycle = computed(() => {
    const st = this.data()?.status_escala;
    const atual = this.step();
    const publicada = st === 'PUBLICADA';
    const coleta =
      st === 'EM_COLETA'
        ? 'Em andamento' + (this.prazo() ? ' · até ' + this.prazo() : '')
        : st === 'RASCUNHO' || !st
          ? 'Aguardando abertura'
          : 'Concluída';
    const itens = [
      { t: 'Coleta de disponibilidade', s: coleta },
      { t: 'Montagem da escala', s: 'Montagem autorizada' },
      { t: 'Validação', s: 'Coordenação de cada pastoral' },
      { t: 'Aprovação da escala', s: 'Publicação autorizada' },
      { t: 'Publicação', s: 'Convocações no WhatsApp' },
    ];
    return itens.map((c, i) => ({
      ...c,
      cls: publicada || i < atual ? 'done' : i === atual ? 'now' : '',
    }));
  });
  readonly percent = computed(() => {
    const d = this.data();
    return d && d.total_convocados
      ? Math.round((100 * d.disponibilidades_respondidas) / d.total_convocados)
      : 0;
  });
  readonly faltam = computed(() => {
    const d = this.data();
    return d && this.data()?.status_escala === 'EM_COLETA'
      ? Math.max(0, d.total_convocados - d.disponibilidades_respondidas)
      : 0;
  });
  readonly pastoraisResumo = computed(() => {
    const lista = this.membros.membros();
    const base = this.data()?.membros_por_pastoral ?? [];
    return base.map((p) => {
      const nome = p.pastoral_nome || p.nome || '';
      const daPastoral = lista.filter((m) => m.pastoral === nome);
      const ativos = daPastoral.filter((m) => m.ativo && m.status_aprovacao === 'APROVADO').length;
      const pend = daPastoral.filter((m) => m.status_aprovacao === 'PENDENTE').length;
      const inat = daPastoral.filter((m) => !m.ativo).length;
      const nAtivos = daPastoral.length ? ativos : (p.total ?? p.quantidade ?? 0);
      const partes = [`${nAtivos} ${nAtivos === 1 ? 'ativo' : 'ativos'}`];
      if (pend) partes.push(`${pend} aguardando aprovação`);
      if (inat) partes.push(`${inat} ${inat === 1 ? 'inativo' : 'inativos'}`);
      return {
        nome,
        detalhe: partes.join(' · '),
        total: daPastoral.length || (p.total ?? p.quantidade ?? 0),
      };
    });
  });
  dow(data: string) {
    const d = new Date(data).toLocaleDateString('pt-BR', {
      weekday: 'short',
      timeZone: 'America/Sao_Paulo',
    });
    return (d.charAt(0).toUpperCase() + d.slice(1)).replace('.', '');
  }
  totalVagas(m: MissaEscala) {
    return m.vagas.reduce((s, v) => s + v.vagas, 0);
  }
  cheia(m: MissaEscala) {
    return m.escalados.length >= this.totalVagas(m);
  }
  equipe(m: MissaEscala) {
    const nomes = m.vagas
      .filter((v) => v.vagas > 0)
      .map((v) => v.pastoral_nome)
      .filter(Boolean);
    const total = this.totalVagas(m);
    return [nomes.join(' e '), `${total} ${total === 1 ? 'servidor' : 'servidores'}`]
      .filter(Boolean)
      .join(' · ');
  }
  readonly data = signal<Dashboard | null>(null);
  readonly error = signal('');
  readonly loading = signal(false);
  readonly month = new Date().toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  async ngOnInit() {
    void this.avisos.atualizar(true);
    await this.load();
  }
  async load() {
    this.loading.set(true);
    this.upcoming.set([]);
    this.upcomingError.set('');
    this.upcomingLoading.set(true);
    this.data.set(null);
    this.error.set('');
    try {
      const now = new Date();
      const [ano, mes] = [now.getFullYear(), now.getMonth() + 1];
      if (!this.membros.membros().length)
        this.membros.listar().subscribe({ error: () => undefined });
      // As consultas são independentes: dispara todas juntas.
      const mesesReq = firstValueFrom(this.api.meses(ano, mes)).catch(() => null);
      const [pastorais, painel] = await Promise.all([
        this.global() ? firstValueFrom(this.api.pastorais()) : Promise.resolve(null),
        firstValueFrom(this.api.dashboard(ano, mes, this.pastoral() || undefined)),
      ]);
      if (pastorais) this.pastorals.set(pastorais);
      this.data.set(painel);
      // O painel já aparece; as próximas celebrações chegam logo depois, no próprio cartão.
      this.loading.set(false);
      try {
        const months = await mesesReq;
        if (!months) throw new Error('meses');
        this.mes.set(months[0] ?? null);
        if (months[0] && pode(this.auth.currentUser(), 'escalas.consultar')) {
          const scale = await firstValueFrom(
            this.api.escala(months[0].id, this.pastoral() || undefined),
          );
          this.upcoming.set(
            scale.missas
              .filter((m) => new Date(m.data).getTime() >= now.getTime())
              .sort((a, b) => a.data.localeCompare(b.data))
              .slice(0, 5),
          );
        }
      } catch {
        this.upcomingError.set('Não foi possível carregar as próximas celebrações.');
      } finally {
        this.upcomingLoading.set(false);
      }
    } catch {
      this.error.set('Não foi possível carregar o painel.');
      this.upcomingLoading.set(false);
    } finally {
      this.loading.set(false);
    }
  }
}

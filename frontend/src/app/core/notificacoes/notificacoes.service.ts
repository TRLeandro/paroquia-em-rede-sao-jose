import { computed, inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { hasRole, MANAGER_ROLES } from '../auth/permissions';
import { Dashboard, EscalaMes } from '../models/calendario.model';
import { MembroService } from '../services/membro.service';
import { CALENDARIO_API, WhatsAppStatus } from '../services/calendario-api';

export interface Notificacao {
  id: string;
  icone: 'clock' | 'alert' | 'calendar' | 'send' | 'check';
  tom: 'gold' | 'navy' | 'green';
  texto: string;
  rota: string;
  /** Quando presente, o sino abre uma ação em vez de navegar. */
  acao?: 'reconectar-whatsapp';
}

/**
 * Central única de avisos do sistema: as telas não mostram faixas de aviso;
 * tudo o que pede atenção aparece no sino da barra lateral.
 */
@Injectable({ providedIn: 'root' })
export class NotificacoesService {
  private readonly api = inject(CALENDARIO_API);
  private readonly auth = inject(AuthService);
  private readonly membros = inject(MembroService);
  private readonly mes = signal<EscalaMes | null>(null);
  private readonly painel = signal<Dashboard | null>(null);
  /** Situação do WhatsApp; só Pároco e Admin consultam. */
  readonly whatsapp = signal<WhatsAppStatus | null>(null);
  private carregando = false;
  private ultima = 0;
  private readonly intervaloMs = 30_000;

  readonly itens = computed<Notificacao[]>(() => {
    const user = this.auth.currentUser();
    if (!user) return [];
    const global = hasRole(user, MANAGER_ROLES);
    const lista: Notificacao[] = [];
    const wa = this.whatsapp();
    if (
      hasRole(user, ['whatsapp.consultar']) &&
      user.whatsapp_modo !== 'manual' &&
      wa &&
      wa.modo !== 'manual' &&
      !wa.conectado
    ) {
      const admin = hasRole(user, ['whatsapp.reconectar']);
      lista.push({
        id: 'whatsapp',
        icone: 'alert',
        tom: 'gold',
        texto: admin
          ? 'WhatsApp desconectado: os avisos não estão sendo enviados. Clique para reconectar'
          : 'WhatsApp desconectado: os avisos não estão sendo enviados. O administrador já foi avisado',
        rota: '/dashboard',
        acao: admin ? 'reconectar-whatsapp' : undefined,
      });
    }
    const nomeMes = new Date().toLocaleDateString('pt-BR', { month: 'long' });
    const pend = this.membros.pendentes().length;
    if (pend && hasRole(user, ['membros.homologar']))
      lista.push({
        id: 'homologacao',
        icone: 'clock',
        tom: 'gold',
        texto: global
          ? `${pend} ${pend === 1 ? 'cadastro aguardando' : 'cadastros aguardando'} homologação`
          : `${pend} ${pend === 1 ? 'cadastro aguardando' : 'cadastros aguardando'} o pároco`,
        rota: global ? '/homologacao' : '/membros',
      });
    const m = this.mes();
    const d = this.painel();
    if (hasRole(user, ['calendario.homologar']) && m?.status_calendario !== 'HOMOLOGADO')
      lista.push({
        id: 'calendario',
        icone: 'calendar',
        tom: 'navy',
        texto: `Calendário de missas de ${nomeMes} aguardando homologação`,
        rota: '/missas',
      });
    if (hasRole(user, ['disponibilidades.consultar']) && m?.status_escala === 'EM_COLETA') {
      const prazo = m.fim_coleta
        ? new Date(m.fim_coleta).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
        : '';
      const resp = d
        ? ` · ${d.disponibilidades_respondidas} de ${d.total_convocados} responderam`
        : '';
      lista.push({
        id: 'coleta',
        icone: 'clock',
        tom: 'navy',
        texto: `Coleta de disponibilidade aberta${prazo ? ' até ' + prazo : ''}${resp}`,
        rota: '/escalas',
      });
    }
    if (
      hasRole(user, ['escalas.adicionar']) &&
      m?.status_escala === 'EM_MONTAGEM' &&
      d?.missas_com_vagas_abertas
    )
      lista.push({
        id: 'vagas',
        icone: 'alert',
        tom: 'gold',
        texto: `${d.missas_com_vagas_abertas} ${d.missas_com_vagas_abertas === 1 ? 'missa' : 'missas'} com vagas em aberto na escala`,
        rota: '/escalas',
      });
    if (hasRole(user, ['escalas.publicar']) && m?.status_escala === 'AGUARDANDO_APROVACAO')
      lista.push({
        id: 'aprovacao',
        icone: 'send',
        tom: 'gold',
        texto: 'Escala enviada pela coordenação aguardando sua aprovação',
        rota: '/escalas',
      });
    return lista;
  });

  /** Recarrega os dados usados pelos avisos (chamado ao trocar de tela). */
  async atualizar(forcar = false) {
    if (this.carregando || !this.auth.currentUser()) return;
    if (!forcar && Date.now() - this.ultima < this.intervaloMs) return;
    this.carregando = true;
    this.ultima = Date.now();
    try {
      const hoje = new Date();
      const [ano, mes] = [hoje.getFullYear(), hoje.getMonth() + 1];
      if (hasRole(this.auth.currentUser(), ['membros.consultar']) && !this.membros.membros().length)
        this.membros.listar().subscribe({ error: () => undefined });
      const [meses, painel] = await Promise.all([
        hasRole(this.auth.currentUser(), ['calendario.consultar'])
          ? firstValueFrom(this.api.meses(ano, mes))
          : Promise.resolve([]),
        hasRole(this.auth.currentUser(), ['painel.consultar'])
          ? firstValueFrom(this.api.dashboard(ano, mes))
          : Promise.resolve(null),
      ]);
      this.mes.set(meses[0] ?? null);
      this.painel.set(painel);
      const usuario = this.auth.currentUser();
      if (hasRole(usuario, ['whatsapp.consultar']) && usuario?.whatsapp_modo !== 'manual')
        this.api
          .whatsappStatus()
          .subscribe({ next: (s) => this.whatsapp.set(s), error: () => undefined });
    } catch {
      // Sem avisos quando a consulta falha; as telas mostram os próprios erros.
    } finally {
      this.carregando = false;
    }
  }
}

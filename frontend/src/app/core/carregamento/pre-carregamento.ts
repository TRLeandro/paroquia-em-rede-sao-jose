import { Injectable, Injector, inject } from '@angular/core';
import { firstValueFrom, Observable } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { pode } from '../auth/permissions';
import { CALENDARIO_API, CalendarioApi } from '../services/calendario-api';
import { MembroService } from '../services/membro.service';
import { CarregamentoService } from './carregamento';

/**
 * Depois de entrar, busca por trás os dados das telas principais do mês atual.
 * As respostas ficam na memória das telas, então a primeira visita a cada tela já é instantânea.
 * Falhas são ignoradas: a tela busca de novo quando for aberta.
 */
@Injectable({ providedIn: 'root' })
export class PreCarregamentoService {
  private readonly injector = inject(Injector);
  private readonly auth = inject(AuthService);
  private readonly carregamento = inject(CarregamentoService);
  private feitoPara: unknown = undefined;

  async aquecer() {
    const usuario = this.auth.currentUser();
    if (!usuario || this.feitoPara === usuario.id) return;
    this.feitoPara = usuario.id;
    // Resolvidos só aqui: o layout (e os testes dele) não precisam desses serviços para existir.
    let api: CalendarioApi;
    let membros: MembroService;
    try {
      api = this.injector.get(CALENDARIO_API);
      membros = this.injector.get(MembroService);
    } catch {
      return;
    }
    const pode_ = (codigo: string) => pode(usuario, codigo);
    const buscar = <T>(obs: () => Observable<T>) =>
      this.carregamento.semSegurarTela(() => firstValueFrom(obs())).catch(() => null);
    const agora = new Date();
    const [ano, mes] = [agora.getFullYear(), agora.getMonth() + 1];
    const [meses] = await Promise.all([
      buscar(() => api.meses(ano, mes)),
      buscar(() => api.pastoraisEscolha()),
      buscar(() => api.funcoesEscolha()),
      buscar(() => api.dashboard(ano, mes)),
      pode_('membros.consultar') ? buscar(() => membros.listar()) : null,
    ]);
    const mesAtual = meses?.[0];
    if (!mesAtual) return;
    await Promise.all([
      buscar(() => api.missas(mesAtual.id)),
      pode_('escalas.consultar') ? buscar(() => api.escala(mesAtual.id)) : null,
    ]);
  }
}

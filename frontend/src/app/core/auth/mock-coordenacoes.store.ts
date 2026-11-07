import { Injectable } from '@angular/core';
import { Concessao } from './auth.models';
import { Grupo } from '../../features/usuarios/acessos.api';
import { DadosCoordenacoes } from '../../features/membros/coordenacoes.api';

@Injectable({ providedIn: 'root' })
export class MockCoordenacoesStore {
  modelos: Grupo[] = [];
  politicas: DadosCoordenacoes['configuracoes'] = [{ pastoral_id: null, version: 0, modelos: [] }];
  nomeacoes: (DadosCoordenacoes['nomeacoes'][number] & { permissoes: Concessao[] })[] = [];
  bases = new Map<number, Concessao[]>();
  efetivas(id: number, base: Concessao[]): Concessao[] {
    const resultado = new Map(structuredClone(base).map((c) => [c.codigo, c]));
    for (const n of this.nomeacoes.filter((n) => n.usuario_id === id))
      for (const c of n.permissoes) {
        if (!c.permitido) continue;
        const atual = resultado.get(c.codigo);
        if (!atual?.permitido) resultado.set(c.codigo, structuredClone(c));
        else {
          atual.todas_pastorais ||= c.todas_pastorais;
          atual.pastorais = atual.todas_pastorais
            ? []
            : [...new Set([...atual.pastorais, ...c.pastorais])];
        }
      }
    return [...resultado.values()];
  }
}

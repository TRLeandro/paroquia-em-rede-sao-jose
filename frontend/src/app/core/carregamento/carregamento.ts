import {
  HttpContextToken,
  HttpEvent,
  HttpInterceptorFn,
  HttpRequest,
  HttpResponse,
} from '@angular/common/http';
import { Injectable, effect, inject, signal } from '@angular/core';
import { Observable, finalize, shareReplay, tap } from 'rxjs';
import { AuthService } from '../auth/auth.service';

/** Requisição de fundo (atualizar memória, pré-carregar): não segura a tela de carregando. */
export const EM_SEGUNDO_PLANO = new HttpContextToken<boolean>(() => false);

/** Requisições em andamento: a tela nova só aparece quando todas terminam. */
@Injectable({ providedIn: 'root' })
export class CarregamentoService {
  readonly pendentes = signal(0);
  private fundo = false;
  get emFundo() {
    return this.fundo;
  }
  /**
   * Dispara uma busca sem segurar a tela de carregando (pré-carregamento).
   * O HttpClient chama os interceptores na hora do subscribe, então a marca vale só para ela.
   */
  semSegurarTela<T>(buscar: () => Promise<T>): Promise<T> {
    this.fundo = true;
    try {
      return buscar();
    } finally {
      this.fundo = false;
    }
  }
}

/**
 * Conta a requisição até chegar a primeira resposta. Com a memória das telas, a cópia guardada
 * chega na hora e a tela já pode aparecer, mesmo com a versão nova ainda a caminho.
 */
export const carregamentoInterceptor: HttpInterceptorFn = (req, next) => {
  const carregamento = inject(CarregamentoService);
  if (req.context.get(EM_SEGUNDO_PLANO) || carregamento.emFundo) return next(req);
  carregamento.pendentes.update((n) => n + 1);
  let contando = true;
  const soltar = () => {
    if (!contando) return;
    contando = false;
    carregamento.pendentes.update((n) => Math.max(0, n - 1));
  };
  return next(req).pipe(
    tap((e) => {
      if (e instanceof HttpResponse) soltar();
    }),
    finalize(soltar),
  );
};

/** Rotas que nunca vão para a memória: sessão, estado ao vivo e links públicos. */
const NAO_GUARDAR =
  /\/(auth|whatsapp|notificacoes|publico|seguranca|csrf|links-coleta|links-lgpd|link-lgpd)\//;
/** Depois disso a cópia guardada é velha demais até para mostrar enquanto atualiza. */
const VALIDADE_MS = 10 * 60 * 1000;

interface Guardado {
  resposta: HttpResponse<unknown>;
  em: number;
}

/**
 * Memória das telas (stale-while-revalidate) para GETs da API.
 *
 * - Tela já visitada (ou pré-carregada): devolve na hora a cópia guardada e busca a versão nova
 *   por trás; quem assina com subscribe recebe as duas, quem usa firstValueFrom fica com a guardada.
 * - Qualquer alteração (POST, PUT, PATCH, DELETE) apaga tudo, para nunca mostrar dado velho
 *   depois de uma ação. Trocar de usuário ou sair também apaga.
 */
@Injectable({ providedIn: 'root' })
export class MemoriaTelasService {
  private readonly guardados = new Map<string, Guardado>();
  private readonly emAndamento = new Map<string, Observable<HttpEvent<unknown>>>();
  private usuario: unknown = undefined;

  constructor() {
    const auth = inject(AuthService);
    effect(() => {
      const id = auth.currentUser()?.id ?? null;
      if (id !== this.usuario) {
        this.usuario = id;
        this.limpar();
      }
    });
  }

  limpar() {
    this.guardados.clear();
    this.emAndamento.clear();
  }

  pegar(chave: string) {
    const g = this.guardados.get(chave);
    if (!g) return null;
    if (Date.now() - g.em > VALIDADE_MS) {
      this.guardados.delete(chave);
      return null;
    }
    // Cópia: a tela pode alterar os objetos que recebe sem estragar o que está guardado.
    return g.resposta.clone({ body: structuredClone(g.resposta.body) });
  }

  guardar(chave: string, resposta: HttpResponse<unknown>) {
    this.guardados.set(chave, {
      resposta: resposta.clone({ body: structuredClone(resposta.body) }),
      em: Date.now(),
    });
  }

  /** Uma busca por endereço por vez: a tela aproveita o pré-carregamento que já está a caminho. */
  compartilhar(chave: string, buscar: () => Observable<HttpEvent<unknown>>) {
    let atual = this.emAndamento.get(chave);
    if (!atual) {
      atual = buscar().pipe(
        tap((e) => {
          if (e instanceof HttpResponse) this.guardar(chave, e);
        }),
        finalize(() => this.emAndamento.delete(chave)),
        shareReplay(1),
      );
      this.emAndamento.set(chave, atual);
    }
    return atual;
  }
}

function podeGuardar(req: HttpRequest<unknown>) {
  return (
    req.method === 'GET' && req.responseType === 'json' && !NAO_GUARDAR.test(req.urlWithParams)
  );
}

export const memoriaTelasInterceptor: HttpInterceptorFn = (req, next) => {
  const memoria = inject(MemoriaTelasService);
  if (req.method !== 'GET' && req.method !== 'HEAD' && req.method !== 'OPTIONS') {
    // Alterou algo: o que estava guardado pode ter ficado velho.
    memoria.limpar();
    return next(req).pipe(finalize(() => memoria.limpar()));
  }
  if (!podeGuardar(req)) return next(req);
  const chave = req.urlWithParams;
  const guardado = memoria.pegar(chave);
  if (!guardado) return memoria.compartilhar(chave, () => next(req));
  // Mostra a cópia na hora; a versão nova chega por trás e substitui na memória.
  const fundo = req.clone({ context: req.context.set(EM_SEGUNDO_PLANO, true) });
  return new Observable<HttpEvent<unknown>>((assinante) => {
    assinante.next(guardado);
    const sub = memoria
      .compartilhar(chave, () => next(fundo))
      .subscribe({
        next: (e) => {
          if (e instanceof HttpResponse && JSON.stringify(e.body) !== JSON.stringify(guardado.body))
            assinante.next(e);
        },
        error: () => assinante.complete(), // a cópia guardada já foi entregue
        complete: () => assinante.complete(),
      });
    return () => sub.unsubscribe();
  });
};

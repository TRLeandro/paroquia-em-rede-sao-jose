import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../core/auth/auth.service';

/** Termo LGPD: link público do membro (/l/:token) ou primeiro acesso do Pároco e do Coordenador. */
interface TermoPublico {
  membro_nome: string;
  menor: boolean;
  responsavel_nome: string | null;
  aceito_em: string | null;
  termo_url: string;
}

export const TERMO_LGPD_URL = '/termos/termo-lgpd-v2.pdf';

@Component({
  selector: 'app-aceite-lgpd',
  imports: [CommonModule],
  templateUrl: './aceite-lgpd.html',
  styleUrl: './aceite-lgpd.css',
})
export class AceiteLgpdComponent implements OnInit {
  private http = inject(HttpClient);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private auth = inject(AuthService);

  readonly publico = this.route.snapshot.data['modo'] === 'publico';
  private token = this.route.snapshot.paramMap.get('token') ?? '';
  private url = `${environment.apiUrl}/publico/lgpd/${encodeURIComponent(this.token)}/`;

  readonly state = signal<'loading' | 'ready' | 'invalid' | 'unavailable'>('loading');
  readonly dados = signal<TermoPublico | null>(null);
  readonly marcado = signal(false);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly termoUrl = signal(TERMO_LGPD_URL);

  readonly itens = [
    {
      icone: 'i-users',
      titulo: 'Dados coletados',
      texto:
        'Nome, data de nascimento, telefone e pastoral. Para menores, também o nome e o telefone do responsável.',
    },
    {
      icone: 'i-calendar',
      titulo: 'Para que usamos',
      texto:
        'Montar as escalas das missas, pedir sua disponibilidade e enviar convocações e lembretes pelo WhatsApp, sempre em mensagem individual.',
    },
    {
      icone: 'i-eye',
      titulo: 'Quem tem acesso',
      texto: 'O pároco, a coordenação da sua pastoral e os administradores do sistema.',
    },
    {
      icone: 'i-lock',
      titulo: 'Onde ficam guardados',
      texto:
        'Em servidores da Microsoft nos Estados Unidos. São apagados em até 90 dias depois que você sai da pastoral ou revoga o aceite.',
    },
    {
      icone: 'i-shield',
      titulo: 'Seus direitos',
      texto:
        'Ver, corrigir ou apagar seus dados e revogar o aceite quando quiser, pela secretaria do Santuário: (63) 3218-8500.',
    },
  ];

  get nome() {
    return this.publico
      ? (this.dados()?.membro_nome ?? '')
      : (this.auth.currentUser()?.nome_completo ?? '');
  }
  get primeiroNome() {
    const d = this.dados();
    const nome = this.publico && d?.menor && d.responsavel_nome ? d.responsavel_nome : this.nome;
    return nome.split(' ')[0];
  }

  ngOnInit() {
    if (this.publico) void this.load();
    else this.state.set('ready');
  }

  async load() {
    this.state.set('loading');
    try {
      const d = await firstValueFrom(this.http.get<TermoPublico>(this.url));
      this.dados.set(d);
      this.termoUrl.set(d.termo_url || TERMO_LGPD_URL);
      this.state.set('ready');
    } catch (e) {
      this.state.set(
        e instanceof HttpErrorResponse && e.status === 404 ? 'invalid' : 'unavailable',
      );
    }
  }

  alternar(ev: Event) {
    this.marcado.set((ev.target as HTMLInputElement).checked);
    this.error.set('');
  }

  async aceitar() {
    if (!this.marcado()) {
      this.error.set('Marque a caixa de aceite para continuar.');
      return;
    }
    this.busy.set(true);
    this.error.set('');
    try {
      if (this.publico) {
        this.dados.set(
          await firstValueFrom(this.http.post<TermoPublico>(this.url, { aceito: true })),
        );
      } else {
        await firstValueFrom(
          this.http.post(`${environment.apiUrl}/auth/aceitar-lgpd/`, { aceito: true }),
        );
        this.auth.marcarLgpdAceito();
        const destino = this.route.snapshot.queryParamMap.get('returnUrl') || '/dashboard';
        await this.router.navigateByUrl(destino.startsWith('/') ? destino : '/dashboard');
      }
    } catch {
      this.error.set('Não foi possível registrar o aceite. Tente de novo.');
    } finally {
      this.busy.set(false);
    }
  }

  sair() {
    this.auth.logout();
  }
}

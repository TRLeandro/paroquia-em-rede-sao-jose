import { statusLabel } from '../../shared/status-label';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { canAccessRoute } from '../../core/auth/permissions';
import { MVP_API } from '../../core/services/mvp-api';
import { Dashboard, MissaEscala } from '../../core/models/mvp.model';
@Component({
  selector: 'app-dashboard',
  imports: [RouterLink, CommonModule],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css',
})
export class DashboardComponent implements OnInit {
  readonly statusLabel = statusLabel;
  private readonly auth = inject(AuthService);
  private readonly api = inject(MVP_API);
  readonly name = computed(() => this.auth.currentUser()?.nome_completo);
  readonly upcoming = signal<MissaEscala[]>([]);
  readonly upcomingError = signal('');
  readonly steps = ['Calendário', 'Coleta', 'Montagem', 'Aprovação', 'Publicação'];
  readonly step = computed(() => {
    const d = this.data();
    return d?.status_escala === 'PUBLICADA'
      ? 4
      : d?.status_escala === 'AGUARDANDO_PAROCO'
        ? 3
        : d?.status_escala === 'EM_MONTAGEM'
          ? 2
          : d?.status_calendario === 'HOMOLOGADO'
            ? 1
            : 0;
  });
  readonly data = signal<Dashboard | null>(null);
  readonly error = signal('');
  readonly loading = signal(false);
  readonly shortcuts = computed(() =>
    [
      { title: 'Membros', icon: 'users', route: '/membros', description: 'Gestão dos membros' },
      { title: 'Escalas', icon: 'list', route: '/escalas', description: 'Organizar as escalas' },
      {
        title: 'Missas',
        icon: 'calendar',
        route: '/missas',
        description: 'Calendário de celebrações',
      },
      {
        title: 'Homologar cadastro',
        icon: 'shield',
        route: '/homologacao',
        description: 'Cadastros pendentes',
      },
    ].filter((i) => canAccessRoute(i.route, this.auth.currentUser())),
  );
  readonly canCalendar = computed(() => canAccessRoute('/missas', this.auth.currentUser()));
  readonly month = new Date().toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  async ngOnInit() {
    await this.load();
  }
  async load() {
    this.loading.set(true);
    this.upcoming.set([]);
    this.upcomingError.set('');
    this.data.set(null);
    this.error.set('');
    try {
      const now = new Date();
      this.data.set(
        await firstValueFrom(this.api.dashboard(now.getFullYear(), now.getMonth() + 1)),
      );
      try {
        const months = await firstValueFrom(this.api.meses(now.getFullYear(), now.getMonth() + 1));
        if (months[0]) {
          const scale = await firstValueFrom(
            this.api.escala(months[0].id, this.auth.currentUser()?.pastoral_id ?? undefined),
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
      }
    } catch {
      this.error.set('Não foi possível carregar o painel.');
    } finally {
      this.loading.set(false);
    }
  }
}

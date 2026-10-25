import { authGuard, guestGuard, roleGuard } from './core/auth/auth.guards';
import {
  ADMINISTRATIVE_ROLES,
  MANAGER_ROLES,
  MEMBER_EDITOR_ROLES,
  PROFILE_MANAGER_ROLES,
} from './core/auth/permissions';
import { Routes } from '@angular/router';
import { AdminLayoutComponent } from './core/layout/admin-layout/admin-layout';

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/login/login').then((m) => m.LoginComponent),
  },
  {
    path: 'recuperar-senha',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./features/auth/recuperar-senha/recuperar-senha').then(
        (m) => m.RecuperarSenhaComponent,
      ),
  },
  {
    path: 'definir-senha',
    loadComponent: () =>
      import('./features/auth/definir-senha/definir-senha').then((m) => m.DefinirSenhaComponent),
  },
  {
    path: '',
    component: AdminLayoutComponent,
    canActivate: [authGuard],
    canActivateChild: [authGuard],
    children: [
      {
        path: 'perfis',
        canActivate: [roleGuard],
        data: { breadcrumb: 'Perfis de acesso', roles: PROFILE_MANAGER_ROLES },
        loadComponent: () => import('./features/perfis/perfis').then((m) => m.PerfisComponent),
      },
      {
        path: '',
        redirectTo: 'dashboard',
        pathMatch: 'full',
      },
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./features/dashboard/dashboard').then((m) => m.DashboardComponent),
        data: { breadcrumb: 'Painel geral' },
      },
      {
        path: 'membros',
        data: { breadcrumb: 'Membros' },
        children: [
          {
            path: '',
            loadComponent: () =>
              import('./features/membros/membros').then((m) => m.MembrosComponent),
            // Herdaria 'Membros' do pai e repetiria o item no breadcrumb
            data: { breadcrumb: null },
          },
          {
            path: 'novo',
            loadComponent: () =>
              import('./features/membros/cadastro-membro/cadastro-membro').then(
                (m) => m.CadastroMembroComponent,
              ),
            canActivate: [roleGuard],
            data: { breadcrumb: 'Novo membro', roles: MEMBER_EDITOR_ROLES },
          },
          {
            path: ':id/editar',
            loadComponent: () =>
              import('./features/membros/cadastro-membro/cadastro-membro').then(
                (m) => m.CadastroMembroComponent,
              ),
            canActivate: [roleGuard],
            data: { breadcrumb: 'Editar membro', roles: MEMBER_EDITOR_ROLES },
          },
          {
            path: ':id',
            loadComponent: () =>
              import('./features/membros/perfil-membro/perfil-membro').then(
                (m) => m.PerfilMembroComponent,
              ),
            canActivate: [roleGuard],
            data: { breadcrumb: 'Perfil do membro', roles: ADMINISTRATIVE_ROLES },
          },
        ],
      },
      {
        path: 'escalas',
        loadComponent: () => import('./features/escalas/escalas').then((m) => m.EscalasComponent),
        data: { breadcrumb: 'Escalas' },
      },
      {
        path: 'calendario',
        canActivate: [roleGuard],
        loadComponent: () =>
          import('./features/calendario/calendario').then((m) => m.CalendarioComponent),
        data: { breadcrumb: 'Calendário litúrgico', roles: ADMINISTRATIVE_ROLES },
      },
      {
        path: 'homologacao',
        canActivate: [roleGuard],
        loadComponent: () =>
          import('./features/homologacao/homologacao').then((m) => m.HomologacaoComponent),
        data: { breadcrumb: 'Homologação', roles: MANAGER_ROLES },
      },
      {
        path: 'configuracoes',
        loadComponent: () =>
          import('./features/configuracoes/configuracoes').then((m) => m.ConfiguracoesComponent),
        data: { breadcrumb: 'Configurações' },
      },
    ],
  },
  {
    path: '**',
    redirectTo: 'dashboard',
  },
];

import { authGuard, guestGuard, lgpdGuard, roleGuard } from './core/auth/auth.guards';
import {
  ADMIN_ROLES,
  ADMINISTRATIVE_ROLES,
  MANAGER_ROLES,
  MEMBER_EDITOR_ROLES,
} from './core/auth/permissions';
import { Router, Routes, UrlMatcher } from '@angular/router';
import { inject } from '@angular/core';
import { AdminLayoutComponent } from './core/layout/admin-layout/admin-layout';

// Um único registro de rota preserva o formulário ao passar de criação para edição.
export const missaUltimaHoraMatcher: UrlMatcher = (segments) => {
  if (segments[0]?.path !== 'missa-ultima-hora' || segments.length > 2) return null;
  return segments[1]
    ? { consumed: segments, posParams: { id: segments[1] } }
    : { consumed: segments };
};

export const routes: Routes = [
  { path: 'disponibilidade/:token', redirectTo: 'd/:token' },
  { path: 'ciencia/:token', redirectTo: 'c/:token' },
  {
    path: 'd/:token',
    loadComponent: () =>
      import('./features/disponibilidade/disponibilidade').then((m) => m.DisponibilidadeComponent),
    data: { kind: 'disponibilidade' },
  },
  {
    path: 'l/:token',
    loadComponent: () => import('./features/lgpd/aceite-lgpd').then((m) => m.AceiteLgpdComponent),
    data: { modo: 'publico' },
  },
  {
    path: 'aceite-lgpd',
    canActivate: [lgpdGuard],
    loadComponent: () => import('./features/lgpd/aceite-lgpd').then((m) => m.AceiteLgpdComponent),
    data: { modo: 'usuario' },
  },
  {
    path: 'c/:token',
    loadComponent: () => import('./features/ciencia/ciencia').then((m) => m.CienciaComponent),
    data: { kind: 'ciencia' },
  },
  {
    path: 'missas',
    component: AdminLayoutComponent,
    canActivate: [authGuard],
    children: [
      {
        path: '',
        canActivate: [roleGuard],
        data: { roles: MANAGER_ROLES, mode: 'missas' },
        loadComponent: () => import('./features/missas/missas').then((m) => m.MissasComponent),
      },
    ],
  },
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
      // Perfis de acesso virou pop-up na tela de Membros (botão ao lado de Cadastrar membro).
      {
        path: 'perfis',
        redirectTo: () => inject(Router).parseUrl('/membros?perfis=1'),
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
        data: { breadcrumb: 'Escalas', mode: 'escalas' },
      },
      {
        path: 'calendario',
        canActivate: [roleGuard],
        loadComponent: () => import('./features/missas/missas').then((m) => m.MissasComponent),
        data: { breadcrumb: 'Missas', roles: MANAGER_ROLES, mode: 'missas' },
      },
      // Missa de última hora virou pop-up em Missas (Nova missa > Missa de última hora).
      {
        matcher: missaUltimaHoraMatcher,
        redirectTo: () => inject(Router).parseUrl('/missas?ultima=1'),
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
        canActivate: [roleGuard],
        loadComponent: () =>
          import('./features/configuracoes/configuracoes').then((m) => m.ConfiguracoesComponent),
        data: { breadcrumb: 'Configurações', roles: ADMIN_ROLES },
      },
    ],
  },
  {
    path: '**',
    redirectTo: 'dashboard',
  },
];

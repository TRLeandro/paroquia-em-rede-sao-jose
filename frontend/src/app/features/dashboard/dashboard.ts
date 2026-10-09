import { Component } from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [MatCardModule, MatButtonModule, MatIconModule, RouterLink],
  template: `
    <div class="space-y-6">
      <!-- Hero Boas-Vindas -->
      <div class="rounded-2xl p-6 bg-gradient-to-r from-primary to-primary-container text-on-primary shadow-sm">
        <div class="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 class="text-2xl md:text-3xl font-bold tracking-tight">
              Santuário Nossa Senhora de Fátima
            </h1>
            <p class="mt-1 text-on-primary-container text-sm md:text-base">
              Painel de Gestão de Pastorais — Paróquia em Rede (Palmas-TO)
            </p>
          </div>
          <div class="flex items-center gap-2 self-start md:self-auto">
            <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-secondary text-on-secondary shadow-xs">
              <span class="w-2 h-2 rounded-full bg-primary animate-pulse"></span>
              Sistema Operacional
            </span>
          </div>
        </div>
      </div>

      <!-- Cards de Atalho Rápido -->
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <mat-card appearance="outlined" class="!bg-surface !border-outline-variant hover:shadow-md transition-shadow">
          <mat-card-header>
            <div mat-card-avatar class="flex items-center justify-center w-10 h-10 rounded-xl bg-primary/10 text-primary">
              <mat-icon>groups</mat-icon>
            </div>
            <mat-card-title class="!text-lg text-on-surface">Membros</mat-card-title>
            <mat-card-subtitle class="text-on-surface-variant">Coroinhas e Acólitos</mat-card-subtitle>
          </mat-card-header>
          <mat-card-content class="pt-2 text-sm text-on-surface-variant">
            Gerencie o cadastro, responsáveis legais de menores e termos de consentimento LGPD.
          </mat-card-content>
          <mat-card-actions align="end">
            <a mat-button routerLink="/membros" class="!text-primary">
              Acessar
              <mat-icon>chevron_right</mat-icon>
            </a>
          </mat-card-actions>
        </mat-card>

        <mat-card appearance="outlined" class="!bg-surface !border-outline-variant hover:shadow-md transition-shadow">
          <mat-card-header>
            <div mat-card-avatar class="flex items-center justify-center w-10 h-10 rounded-xl bg-secondary/20 text-on-surface">
              <mat-icon>calendar_month</mat-icon>
            </div>
            <mat-card-title class="!text-lg text-on-surface">Escalas</mat-card-title>
            <mat-card-subtitle class="text-on-surface-variant">Calendário Mensal</mat-card-subtitle>
          </mat-card-header>
          <mat-card-content class="pt-2 text-sm text-on-surface-variant">
            Acompanhe disponibilidades enviadas via Magic Link e monte as escalas litúrgicas.
          </mat-card-content>
          <mat-card-actions align="end">
            <a mat-button routerLink="/escalas" class="!text-primary">
              Acessar
              <mat-icon>chevron_right</mat-icon>
            </a>
          </mat-card-actions>
        </mat-card>

        <mat-card appearance="outlined" class="!bg-surface !border-outline-variant hover:shadow-md transition-shadow">
          <mat-card-header>
            <div mat-card-avatar class="flex items-center justify-center w-10 h-10 rounded-xl bg-tertiary/10 text-tertiary">
              <mat-icon>verified</mat-icon>
            </div>
            <mat-card-title class="!text-lg text-on-surface">Homologação</mat-card-title>
            <mat-card-subtitle class="text-on-surface-variant">Aprovação do Pároco</mat-card-subtitle>
          </mat-card-header>
          <mat-card-content class="pt-2 text-sm text-on-surface-variant">
            Validação oficial de escalas prontas e homologação pastoral de novos voluntários.
          </mat-card-content>
          <mat-card-actions align="end">
            <a mat-button routerLink="/homologacao" class="!text-primary">
              Acessar
              <mat-icon>chevron_right</mat-icon>
            </a>
          </mat-card-actions>
        </mat-card>

        <mat-card appearance="outlined" class="!bg-surface !border-outline-variant hover:shadow-md transition-shadow">
          <mat-card-header>
            <div mat-card-avatar class="flex items-center justify-center w-10 h-10 rounded-xl bg-surface-container text-on-surface-variant">
              <mat-icon>settings</mat-icon>
            </div>
            <mat-card-title class="!text-lg text-on-surface">Configurações</mat-card-title>
            <mat-card-subtitle class="text-on-surface-variant">Perfis e Parâmetros</mat-card-subtitle>
          </mat-card-header>
          <mat-card-content class="pt-2 text-sm text-on-surface-variant">
            Grade de celebrações fixas, integração WhatsApp e gerenciamento de perfis RBAC.
          </mat-card-content>
          <mat-card-actions align="end">
            <a mat-button routerLink="/configuracoes" class="!text-primary">
              Acessar
              <mat-icon>chevron_right</mat-icon>
            </a>
          </mat-card-actions>
        </mat-card>
      </div>
    </div>
  `,
})
export class DashboardComponent {}

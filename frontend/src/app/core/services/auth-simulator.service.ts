import { Injectable, signal } from '@angular/core';
import { PapelUsuario } from '../models/membro.model';

@Injectable({
  providedIn: 'root',
})
export class AuthSimulatorService {
  private readonly STORAGE_KEY = 'paroquia_perfil_usuario';
  
  // Perfil padrão: Pároco (para permitir a homologação e verificação completa)
  private readonly papelAtualSignal = signal<PapelUsuario>(this.recuperarPapelSalvo());

  readonly papelAtual = this.papelAtualSignal.asReadonly();

  definirPapel(papel: PapelUsuario): void {
    this.papelAtualSignal.set(papel);
    try {
      localStorage.setItem(this.STORAGE_KEY, papel);
    } catch {
      // Ignora falhas de localStorage em ambientes restritos/testes
    }
  }

  isParoco(): boolean {
    return this.papelAtualSignal() === 'Pároco' || this.papelAtualSignal() === 'Administrador';
  }

  isCoordenador(): boolean {
    return this.papelAtualSignal() === 'Coordenador';
  }

  alternarParaParoco(): void {
    this.definirPapel('Pároco');
  }

  alternarParaCoordenador(): void {
    this.definirPapel('Coordenador');
  }

  private recuperarPapelSalvo(): PapelUsuario {
    try {
      const salvo = localStorage.getItem(this.STORAGE_KEY);
      if (salvo === 'Pároco' || salvo === 'Coordenador' || salvo === 'Administrador') {
        return salvo as PapelUsuario;
      }
    } catch {
      // Fallback
    }
    return 'Pároco';
  }
}

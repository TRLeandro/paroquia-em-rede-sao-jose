import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { MembrosComponent } from './membros';
import { AuthPerfilService } from '../../core/services/auth-perfil.service';
import { MembroService } from '../../core/services/membro.service';
import { ToastService } from '../../shared/services/toast.service';

describe('MembrosComponent', () => {
  let component: MembrosComponent;
  let fixture: ComponentFixture<MembrosComponent>;
  let authService: AuthPerfilService;
  let toastService: ToastService;
  let membroService: MembroService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MembrosComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(MembrosComponent);
    component = fixture.componentInstance;
    authService = TestBed.inject(AuthPerfilService);
    toastService = TestBed.inject(ToastService);
    membroService = TestBed.inject(MembroService);
    fixture.detectChanges();
  });

  it('deve criar o componente e renderizar o título da gestão de membros', () => {
    expect(component).toBeTruthy();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h1')?.textContent).toContain('Gestão de Membros');
  });

  it('deve alternar limpa e reativamente entre as pastorais Coroinhas e Acólitos', () => {
    // Por padrão, inicia na pastoral dos Coroinhas (id = 1)
    expect(component.selectedPastoralId()).toBe(1);
    const coroinhas = component.membrosFiltrados();
    expect(coroinhas.length).toBeGreaterThan(0);
    expect(coroinhas.every((m) => m.pastoral_id === 1)).toBe(true);

    // Alterna para Acólitos & Cerimoniários (id = 2)
    component.selecionarPastoral(2);
    fixture.detectChanges();
    expect(component.selectedPastoralId()).toBe(2);
    const acolitos = component.membrosFiltrados();
    expect(acolitos.length).toBeGreaterThan(0);
    expect(acolitos.every((m) => m.pastoral_id === 2)).toBe(true);

    // Alterna para Todas (id = null)
    component.selecionarPastoral(null);
    fixture.detectChanges();
    expect(component.selectedPastoralId()).toBeNull();
    expect(component.membrosFiltrados().length).toBe(component.todosMembros().length);
  });

  it('deve filtrar reativamente por status de aprovação (PENDENTE, APROVADO, RECUSADO)', () => {
    component.selecionarPastoral(null);

    // Filtra por Pendentes
    component.filtrarStatusAprovacao('PENDENTE');
    fixture.detectChanges();
    expect(component.statusAprovacaoFilter()).toBe('PENDENTE');
    expect(component.membrosFiltrados().every((m) => m.status_aprovacao === 'PENDENTE')).toBe(true);

    // Filtra por Aprovados
    component.filtrarStatusAprovacao('APROVADO');
    fixture.detectChanges();
    expect(component.statusAprovacaoFilter()).toBe('APROVADO');
    expect(component.membrosFiltrados().every((m) => m.status_aprovacao === 'APROVADO')).toBe(true);

    // Filtra por Recusados
    component.filtrarStatusAprovacao('RECUSADO');
    fixture.detectChanges();
    expect(component.statusAprovacaoFilter()).toBe('RECUSADO');
    expect(component.membrosFiltrados().every((m) => m.status_aprovacao === 'RECUSADO')).toBe(true);
  });

  it('deve filtrar reativamente por situação ativa e inativa', () => {
    component.selecionarPastoral(null);

    // Filtra por Ativos
    component.filtrarAtivo(true);
    fixture.detectChanges();
    expect(component.ativoFilter()).toBe(true);
    expect(component.membrosFiltrados().every((m) => m.ativo === true)).toBe(true);

    // Filtra por Inativos
    component.filtrarAtivo(false);
    fixture.detectChanges();
    expect(component.ativoFilter()).toBe(false);
    expect(component.membrosFiltrados().every((m) => m.ativo === false)).toBe(true);
  });

  it('deve realizar busca rápida instantânea por nome', () => {
    component.selecionarPastoral(null);
    component.onSearchInput('Lucas');
    fixture.detectChanges();

    const resultados = component.membrosFiltrados();
    expect(resultados.length).toBe(1);
    expect(resultados[0].nome).toContain('Lucas Oliveira Prado');
  });

  it('deve exibir o botão Desativar apenas para Pároco e Admin, ocultando para Coordenador', () => {
    component.selecionarPastoral(1);

    // Com perfil Pároco
    authService.setRole('Pároco');
    fixture.detectChanges();
    expect(authService.canDesativar()).toBe(true);
    const compiledParoco = fixture.nativeElement as HTMLElement;
    const botoesDesativarParoco = compiledParoco.querySelectorAll('.action-btn-danger');
    expect(botoesDesativarParoco.length).toBeGreaterThan(0);

    // Com perfil Admin
    authService.setRole('Admin');
    fixture.detectChanges();
    expect(authService.canDesativar()).toBe(true);
    const botoesDesativarAdmin = fixture.nativeElement.querySelectorAll('.action-btn-danger');
    expect(botoesDesativarAdmin.length).toBeGreaterThan(0);

    // Com perfil Coordenador: botão NÃO deve aparecer
    authService.setRole('Coordenador');
    fixture.detectChanges();
    expect(authService.canDesativar()).toBe(false);
    const compiledCoord = fixture.nativeElement as HTMLElement;
    const botoesDesativarCoord = compiledCoord.querySelectorAll('.action-btn-danger');
    expect(botoesDesativarCoord.length).toBe(0);
  });

  it('deve abrir o modal de aviso individual com contagem de caracteres e modelos rápidos', () => {
    const membro = component.todosMembros()[0];
    component.abrirModalAviso(membro);
    fixture.detectChanges();

    expect(component.isAvisoOpen()).toBe(true);
    expect(component.avisoMembro()?.id).toBe(membro.id);

    // Aplica template rápido
    const template = component.templatesAviso[0];
    component.aplicarTemplateAviso(template);
    fixture.detectChanges();
    expect(component.avisoTexto()).toBe(template.texto);
    expect(component.caracteresRestantes()).toBe(
      component.maxCaracteresAviso - template.texto.length
    );

    // Validação de mensagem vazia
    component.avisoTexto.set('');
    component.enviarAviso();
    expect(component.avisoTentouEnviar()).toBe(true);
    expect(component.isAvisoOpen()).toBe(true);
  });

  it('deve enviar o aviso com feedback visual (toast) e fechar o modal', () => {
    const spyToast = vi.spyOn(toastService, 'success');
    vi.spyOn(membroService, 'enviarAviso').mockReturnValue(
      of({ status: 'ENVIADO', destinatario: '(63) 98411-2233', enviado_para_responsavel: false })
    );

    const membro = component.todosMembros()[0];
    component.abrirModalAviso(membro);
    component.avisoTexto.set('Lembrete de escala confirmado.');

    component.enviarAviso();
    fixture.detectChanges();

    expect(component.isAvisoOpen()).toBe(false);
    expect(spyToast).toHaveBeenCalled();
  });

  it('deve desativar membro e disparar toast de sucesso', () => {
    authService.setRole('Pároco');
    const spyToast = vi.spyOn(toastService, 'success');
    const membroAtivo = component.todosMembros().find((m) => m.ativo)!;
    vi.spyOn(membroService, 'desativarMembro').mockReturnValue(
      of({ id: membroAtivo.id, ativo: false })
    );

    component.abrirConfirmarDesativar(membroAtivo);
    fixture.detectChanges();
    expect(component.isConfirmarDesativarOpen()).toBe(true);

    component.confirmarDesativacao();
    fixture.detectChanges();

    expect(component.isConfirmarDesativarOpen()).toBe(false);
    expect(spyToast).toHaveBeenCalledWith(
      expect.stringContaining(`desativado com sucesso`)
    );
  });

  it('deve renderizar cards adaptados para mobile', () => {
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    const mobileCards = compiled.querySelectorAll('.member-mobile-card');
    expect(mobileCards.length).toBeGreaterThan(0);
  });
});

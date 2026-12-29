import { usuarioTeste } from '../../../testing/auth-stub';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { authMembros, providersMembros } from '../../../testing/membros';
import { MembroService } from '../../core/services/membro.service';
import { HomologacaoComponent } from './homologacao';

describe('HomologacaoComponent', () => {
  let component: HomologacaoComponent;
  let fixture: ComponentFixture<HomologacaoComponent>;
  let auth: ReturnType<typeof authMembros>;
  let membroService: MembroService;

  beforeEach(async () => {
    auth = authMembros();
    await TestBed.configureTestingModule({
      imports: [HomologacaoComponent],
      providers: [provideRouter([]), ...providersMembros(auth)],
    }).compileComponents();

    membroService = TestBed.inject(MembroService);
    // Garante perfil inicial de Pároco

    fixture = TestBed.createComponent(HomologacaoComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('deve criar o componente e exibir tela de homologação quando perfil for Pároco', () => {
    expect(component).toBeTruthy();
    expect(component.isParoco()).toBe(true);

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.page-title')?.textContent).toContain('Homologar cadastro');
  });

  it('deve exibir mensagem de acesso restrito quando perfil for Coordenador', () => {
    auth.currentUser.set(usuarioTeste('COORDENADOR'));
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.empty-state-title')?.textContent).toContain(
      'É necessário acesso para homologar cadastros',
    );
  });

  it('ao aprovar, deve exibir no card o nome exato de quem foi aprovado e avançar contador na próxima pendência', () => {
    const pendentesIniciais = component.filaPendentes();
    expect(pendentesIniciais.length).toBeGreaterThan(1);

    const primeiroMembro = pendentesIniciais[0];
    const segundoMembro = pendentesIniciais[1];

    expect(component.numeroPendenciaAtual()).toBe(1);
    expect(component.membroExibido()?.nome).toBe(primeiroMembro.nome);

    // Aprova o primeiro membro
    component.aprovarCadastro();
    component.confirmarAprovacao();
    fixture.detectChanges();

    expect(component.estadoDecisao()).toBe('aprovado');
    // Card e membro exibido DEVEM manter o primeiro membro (Beatrice) e NÃO trocar precocemente
    expect(component.membroDecidido()?.nome).toBe(primeiroMembro.nome);
    expect(component.membroExibido()?.nome).toBe(primeiroMembro.nome);

    const compiled = fixture.nativeElement as HTMLElement;
    const noteSucesso = compiled.querySelector('.note-green');
    expect(noteSucesso?.textContent).toContain('Cadastro homologado');
    expect(noteSucesso?.textContent).toContain(primeiroMembro.nome);
    expect(noteSucesso?.textContent).not.toContain(segundoMembro.nome);

    // Clica em próxima pendência
    component.proximaPendencia();
    fixture.detectChanges();

    expect(component.estadoDecisao()).toBe('idle');
    expect(component.membroDecidido()).toBeNull();
    // Agora sim o membro em exibição é o segundo, e o contador avança para 2
    expect(component.membroExibido()?.nome).toBe(segundoMembro.nome);
    expect(component.numeroPendenciaAtual()).toBe(2);
    expect(component.totalDecididosNaSessao()).toBe(1);
  });

  it('ao aprovar o último pendente, deve exibir a confirmação antes de ir para a fila concluída', () => {
    // Esvazia os pendentes até sobrar apenas 1
    while (component.filaPendentes().length > 1) {
      component.aprovarCadastro();
      component.confirmarAprovacao();
      component.proximaPendencia();
      fixture.detectChanges();
    }

    expect(component.filaPendentes().length).toBe(1);
    const ultimoMembro = component.filaPendentes()[0];

    // Aprova o último
    component.aprovarCadastro();
    component.confirmarAprovacao();
    fixture.detectChanges();

    // A fila agora está vazia de pendentes no serviço...
    expect(component.filaVazia()).toBe(true);
    // ...MAS o estadoDecisao é 'aprovado', logo NÃO pula para "Fila concluída" ainda!
    expect(component.estadoDecisao()).toBe('aprovado');
    expect(component.membroExibido()?.nome).toBe(ultimoMembro.nome);

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.empty-queue')).toBeNull();
    const noteSucesso = compiled.querySelector('.note-green');
    expect(noteSucesso).toBeTruthy();
    expect(noteSucesso?.textContent).toContain(ultimoMembro.nome);

    // Ao avançar para concluir, aí sim a fila concluída é mostrada
    component.proximaPendencia();
    fixture.detectChanges();

    expect(component.estadoDecisao()).toBe('idle');
    expect(compiled.querySelector('.empty-queue')).toBeTruthy();
    expect(compiled.querySelector('.empty-queue')?.textContent).toContain(
      'Fila de homologação concluída',
    );
  });

  it('deve recusar cadastro com confirmação sem exigir justificativa', () => {
    const membro = component.membroAtual();
    expect(membro).toBeTruthy();

    component.iniciarRecusa();
    expect(component.estadoDecisao()).toBe('recusando');

    component.confirmarRecusa();
    fixture.detectChanges();

    expect(component.estadoDecisao()).toBe('recusado');
    expect(component.membroDecidido()?.nome).toBe(membro?.nome);
    expect(membroService.membros().find((m) => m.id === membro?.id)?.status_aprovacao).toBe(
      'RECUSADO',
    );
  });

  it('exibe "Não informada" quando data_nascimento do membro pendente é null', () => {
    component.membroAtual.set({
      id: 99,
      nome: 'Pendente Sem Data',
      data_nascimento: null,
      telefone: '63999990099',
      pastoral_id: 1,
      pastoral: { id: 1, nome: 'Coroinhas' },
      status_aprovacao: 'PENDENTE',
      ativo: true,
      responsavel: null,
      data_consentimento_lgpd: null,
    });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Não informada');
  });
});

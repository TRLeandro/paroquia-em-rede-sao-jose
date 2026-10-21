import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Membro, PastoralTipo, VinculoResponsavel } from '../../../core/models/membro.model';
import { AuthSimulatorService } from '../../../core/services/auth-simulator.service';
import { MembroService } from '../../../core/services/membro.service';
import { DateMaskDirective } from '../../../shared/directives/date-mask.directive';
import { LgpdModalComponent } from '../../../shared/components/lgpd-modal/lgpd-modal';
import { PhoneMaskDirective } from '../../../shared/directives/phone-mask.directive';

@Component({
  selector: 'app-cadastro-membro',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterLink,
    PhoneMaskDirective,
    DateMaskDirective,
    LgpdModalComponent,
  ],
  templateUrl: './cadastro-membro.html',
  styleUrl: './cadastro-membro.css',
})
export class CadastroMembroComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly membroService = inject(MembroService);
  private readonly authService = inject(AuthSimulatorService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  membroId: string | null = null;
  modoEdicao = false;

  formMembro!: FormGroup;
  submetido = signal(false);
  salvoComSucesso = signal(false);
  modalLgpdAberto = signal(false);

  // Anexo de documento
  nomeArquivoAnexado = signal<string>('termo-consentimento.pdf');
  arquivoSelecionado = signal<boolean>(false);

  // Sinais computados para idade e menoridade
  readonly idadeCalculada = signal<number | null>(null);
  readonly isMenor = computed(() => {
    const idade = this.idadeCalculada();
    return idade !== null && idade < 18;
  });

  readonly papelAtual = this.authService.papelAtual;

  readonly pastorais: PastoralTipo[] = [
    'Pastoral dos Coroinhas',
    'Acólitos & Cerimoniários',
  ];

  readonly vinculos: VinculoResponsavel[] = [
    'Mãe',
    'Pai',
    'Avô / Avó',
    'Tutor legal',
  ];

  ngOnInit(): void {
    this.inicializarFormulario();

    this.route.paramMap.subscribe((params) => {
      const id = params.get('id');
      if (id) {
        this.membroId = id;
        this.modoEdicao = true;
        this.carregarMembroParaEdicao(id);
      }
    });
  }

  private inicializarFormulario(): void {
    this.formMembro = this.fb.group({
      nome: ['', [Validators.required, Validators.minLength(3)]],
      dataNascimento: ['', [Validators.required]],
      pastoral: ['Pastoral dos Coroinhas' as PastoralTipo, [Validators.required]],
      telefone: [''],
      // Responsável Legal (dinâmico)
      nomeResponsavel: [''],
      vinculoResponsavel: ['Mãe' as VinculoResponsavel],
      telefoneResponsavel: [''],
      // Consentimento LGPD
      termoConsentimento: [false, [Validators.requiredTrue]],
    });

    // Monitora data de nascimento para calcular maioridade
    this.formMembro.get('dataNascimento')?.valueChanges.subscribe((valor) => {
      this.atualizarCalculoMaioridade(valor);
    });

    // Aplica regras de validação inicial
    this.atualizarValidadoresResponsavel(this.isMenor());
  }

  private atualizarCalculoMaioridade(dataStr: string): void {
    const idade = this.membroService.calcularIdade(dataStr);
    this.idadeCalculada.set(idade);
    this.atualizarValidadoresResponsavel(this.isMenor());
  }

  private atualizarValidadoresResponsavel(menorDeIdade: boolean): void {
    const ctrlNomeResp = this.formMembro.get('nomeResponsavel');
    const ctrlVinculoResp = this.formMembro.get('vinculoResponsavel');
    const ctrlTelResp = this.formMembro.get('telefoneResponsavel');
    const ctrlTelefone = this.formMembro.get('telefone');

    if (menorDeIdade) {
      // Para menores de 18 anos: telefone próprio é opcional (menor sem celular)
      ctrlTelefone?.clearValidators();

      // Responsável legal é obrigatório
      ctrlNomeResp?.setValidators([Validators.required, Validators.minLength(3)]);
      ctrlVinculoResp?.setValidators([Validators.required]);
      ctrlTelResp?.setValidators([Validators.required, Validators.minLength(14)]); // (XX) XXXXX-XXXX
    } else {
      // Para maiores de 18 anos: telefone próprio é obrigatório
      ctrlTelefone?.setValidators([Validators.required, Validators.minLength(14)]);

      // Responsável legal não é obrigatório para maiores
      ctrlNomeResp?.clearValidators();
      ctrlVinculoResp?.clearValidators();
      ctrlTelResp?.clearValidators();
    }

    ctrlTelefone?.updateValueAndValidity({ emitEvent: false });
    ctrlNomeResp?.updateValueAndValidity({ emitEvent: false });
    ctrlVinculoResp?.updateValueAndValidity({ emitEvent: false });
    ctrlTelResp?.updateValueAndValidity({ emitEvent: false });
  }

  private carregarMembroParaEdicao(id: string): void {
    this.membroService.obterPorId(id).subscribe((membro) => {
      if (!membro) {
        this.router.navigate(['/membros']);
        return;
      }

      this.formMembro.patchValue({
        nome: membro.nome,
        dataNascimento: membro.dataNascimento,
        pastoral: membro.pastoral,
        telefone: membro.telefone,
        nomeResponsavel: membro.responsavel?.nome || '',
        vinculoResponsavel: membro.responsavel?.vinculo || 'Mãe',
        telefoneResponsavel: membro.responsavel?.telefone || '',
        termoConsentimento: membro.termoConsentimento.aceito,
      });

      if (membro.termoConsentimento.nomeDocumento) {
        this.nomeArquivoAnexado.set(membro.termoConsentimento.nomeDocumento);
        this.arquivoSelecionado.set(true);
      }

      this.atualizarCalculoMaioridade(membro.dataNascimento);
    });
  }

  // Lista de erros para o banner consolidado
  obterListaErros(): string[] {
    const erros: string[] = [];
    const f = this.formMembro;

    if (f.get('nome')?.invalid) {
      erros.push('Nome completo é obrigatório (mínimo de 3 caracteres).');
    }
    if (f.get('dataNascimento')?.invalid) {
      erros.push('Data de nascimento é obrigatória e deve ser válida.');
    }
    if (this.isMenor()) {
      if (f.get('nomeResponsavel')?.invalid) {
        erros.push('Nome do responsável legal é obrigatório para menores de 18 anos.');
      }
      if (f.get('telefoneResponsavel')?.invalid) {
        erros.push('Telefone/WhatsApp do responsável legal é obrigatório para menores.');
      }
    } else {
      if (f.get('telefone')?.invalid) {
        erros.push('Telefone/WhatsApp é obrigatório.');
      }
    }
    if (f.get('termoConsentimento')?.invalid) {
      erros.push('É obrigatório confirmar a leitura e assinatura do termo LGPD.');
    }

    return erros;
  }

  onSimularUpload(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      const file = input.files[0];
      this.nomeArquivoAnexado.set(file.name);
      this.arquivoSelecionado.set(true);
    }
  }

  abrirModalLgpd(): void {
    this.modalLgpdAberto.set(true);
  }

  fecharModalLgpd(): void {
    this.modalLgpdAberto.set(false);
  }

  confirmarLgpdPeloModal(): void {
    this.formMembro.get('termoConsentimento')?.setValue(true);
    this.modalLgpdAberto.set(false);
  }

  onSubmit(): void {
    this.submetido.set(true);

    if (this.formMembro.invalid) {
      this.formMembro.markAllAsTouched();
      return;
    }

    const formVal = this.formMembro.value;
    const funcaoPadrao = formVal.pastoral === 'Pastoral dos Coroinhas' ? 'Coroinha' : 'Acólito';

    const dadosMembro: Partial<Membro> = {
      nome: formVal.nome.trim(),
      dataNascimento: formVal.dataNascimento,
      pastoral: formVal.pastoral,
      telefone: formVal.telefone,
      funcao: funcaoPadrao,
      responsavel: this.isMenor() && formVal.nomeResponsavel
        ? {
            nome: formVal.nomeResponsavel.trim(),
            vinculo: formVal.vinculoResponsavel,
            telefone: formVal.telefoneResponsavel,
          }
        : undefined,
      termoConsentimento: {
        aceito: true,
        dataAceite: new Date().toLocaleDateString('pt-BR'),
        nomeDocumento: this.nomeArquivoAnexado(),
      },
    };

    if (this.modoEdicao && this.membroId) {
      this.membroService.atualizar(this.membroId, dadosMembro).subscribe(() => {
        this.salvoComSucesso.set(true);
        setTimeout(() => this.router.navigate(['/membros']), 1200);
      });
    } else {
      this.membroService.cadastrar(dadosMembro as Omit<Membro, 'id'>).subscribe(() => {
        this.salvoComSucesso.set(true);
        setTimeout(() => this.router.navigate(['/membros']), 1200);
      });
    }
  }

  voltar(): void {
    this.router.navigate(['/membros']);
  }
}

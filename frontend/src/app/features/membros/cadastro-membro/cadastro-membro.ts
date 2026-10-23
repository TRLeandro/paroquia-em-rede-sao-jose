import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Membro, PastoralTipo } from '../../../core/models/membro.model';
import { AuthSimulatorService } from '../../../core/services/auth-simulator.service';
import { MembroService } from '../../../core/services/membro.service';
import { DateMaskDirective } from '../../../shared/directives/date-mask.directive';
import { PhoneMaskDirective } from '../../../shared/directives/phone-mask.directive';
import { dataNascimentoValidator } from '../../../shared/validators/date.validator';

@Component({
  selector: 'app-cadastro-membro',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    PhoneMaskDirective,
    DateMaskDirective,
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
      dataNascimento: ['', [Validators.required, dataNascimentoValidator]],
      pastoral: ['Pastoral dos Coroinhas' as PastoralTipo, [Validators.required]],
      telefone: [''],
      // Responsável Legal (dinâmico)
      nomeResponsavel: [''],
      dataNascimentoResponsavel: [''],
      telefoneResponsavel: [''],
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
    const ctrlDataNascResp = this.formMembro.get('dataNascimentoResponsavel');
    const ctrlTelResp = this.formMembro.get('telefoneResponsavel');
    const ctrlTelefone = this.formMembro.get('telefone');

    if (menorDeIdade) {
      // Para menores de 18 anos: telefone próprio é opcional (menor sem celular)
      ctrlTelefone?.clearValidators();

      // Responsável legal é obrigatório
      ctrlNomeResp?.setValidators([Validators.required, Validators.minLength(3)]);
      ctrlDataNascResp?.setValidators([Validators.required, dataNascimentoValidator]);
      ctrlTelResp?.setValidators([Validators.required, Validators.minLength(14)]); // (XX) XXXXX-XXXX
    } else {
      // Para maiores de 18 anos: telefone próprio é obrigatório
      ctrlTelefone?.setValidators([Validators.required, Validators.minLength(14)]);

      // Responsável legal não é obrigatório para maiores (mas dados preenchidos são preservados)
      ctrlNomeResp?.clearValidators();
      ctrlDataNascResp?.clearValidators();
      ctrlTelResp?.clearValidators();
    }

    ctrlTelefone?.updateValueAndValidity({ emitEvent: false });
    ctrlNomeResp?.updateValueAndValidity({ emitEvent: false });
    ctrlDataNascResp?.updateValueAndValidity({ emitEvent: false });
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
        dataNascimentoResponsavel:
          membro.responsavel?.dataNascimento || membro.responsavel?.data_nascimento || '',
        telefoneResponsavel: membro.responsavel?.telefone || '',
      });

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

    const cDataNasc = f.get('dataNascimento');
    if (cDataNasc?.invalid) {
      if (cDataNasc.hasError('dataFutura')) {
        erros.push('Data de nascimento não pode estar no futuro.');
      } else if (cDataNasc.hasError('dataInexistente')) {
        erros.push('Data de nascimento inexistente no calendário.');
      } else {
        erros.push('Data de nascimento é obrigatória e deve ser válida (dd/mm/aaaa).');
      }
    }

    if (this.isMenor()) {
      if (f.get('nomeResponsavel')?.invalid) {
        erros.push('Nome do responsável legal é obrigatório para menores de 18 anos.');
      }
      const cDataResp = f.get('dataNascimentoResponsavel');
      if (cDataResp?.invalid) {
        if (cDataResp.hasError('dataFutura')) {
          erros.push('Data do responsável não pode estar no futuro.');
        } else if (cDataResp.hasError('dataInexistente')) {
          erros.push('Data do responsável inexistente no calendário.');
        } else {
          erros.push('Data de nascimento do responsável legal é obrigatória (dd/mm/aaaa).');
        }
      }
      if (f.get('telefoneResponsavel')?.invalid) {
        erros.push('Telefone/WhatsApp do responsável legal é obrigatório para menores.');
      }
    } else {
      if (f.get('telefone')?.invalid) {
        erros.push('Telefone/WhatsApp é obrigatório para maiores de 18 anos.');
      }
    }

    return erros;
  }

  onSubmit(): void {
    this.submetido.set(true);

    if (this.formMembro.invalid) {
      this.formMembro.markAllAsTouched();
      return;
    }

    const formVal = this.formMembro.value;
    const funcaoPadrao = formVal.pastoral === 'Pastoral dos Coroinhas' ? 'Coroinha' : 'Acólito';

    // B7: Se o responsável foi informado, preserva-o mesmo em caso de adulto
    const temResponsavel = Boolean(formVal.nomeResponsavel?.trim());
    const responsavelObj = temResponsavel
      ? {
          nome: formVal.nomeResponsavel.trim(),
          telefone: formVal.telefoneResponsavel || '',
          dataNascimento: formVal.dataNascimentoResponsavel || '',
        }
      : undefined;

    const dadosMembro: Partial<Membro> = {
      nome: formVal.nome.trim(),
      dataNascimento: formVal.dataNascimento,
      pastoral: formVal.pastoral,
      telefone: formVal.telefone,
      funcao: funcaoPadrao,
      responsavel: responsavelObj,
      termoConsentimento: {
        aceito: false,
        nomeDocumento: 'termo-consentimento-lgpd.pdf',
        infoDocumento:
          'Aceite pendente: o membro (ou o responsável) aceita no primeiro Magic Link, após a aprovação',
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

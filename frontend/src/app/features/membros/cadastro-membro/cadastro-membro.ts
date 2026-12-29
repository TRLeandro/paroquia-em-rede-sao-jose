import { RouterLink } from '@angular/router';
import { ToastService } from '../../../shared/services/toast.service';
import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import {
  MembroEscrita,
  PessoaParaMembro,
  PessoaParaMembroDetalhe,
} from '../../../core/models/membro.model';
import { AuthService } from '../../../core/auth/auth.service';
import { hasRole, pode } from '../../../core/auth/permissions';
import { PERFIS_API } from '../../perfis/perfis.api';
import { Pastoral } from '../../perfis/perfis.models';
import { DestroyRef } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { forkJoin, of, finalize, Subscription } from 'rxjs';
import { nascimentoISO, telefoneFormatado } from '../../../core/services/membro-data';
import { MembroService } from '../../../core/services/membro.service';
import { DateMaskDirective } from '../../../shared/directives/date-mask.directive';
import { PhoneMaskDirective } from '../../../shared/directives/phone-mask.directive';
import { dataNascimentoValidator } from '../../../shared/validators/date.validator';
import { HttpErrorResponse } from '@angular/common/http';

@Component({
  selector: 'app-cadastro-membro',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink, PhoneMaskDirective, DateMaskDirective],
  templateUrl: './cadastro-membro.html',
  styleUrl: './cadastro-membro.css',
})
export class CadastroMembroComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly membroService = inject(MembroService);
  private readonly authService = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  membroId: number | null = null;
  modoEdicao = false;
  readonly nomeMembro = signal('');

  formMembro!: FormGroup;
  submetido = signal(false);
  salvoComSucesso = signal(false);

  // Sinais computados para idade e menoridade
  readonly idadeCalculada = signal<number | null>(null);
  readonly isMenor = computed(() => {
    const idade = this.idadeCalculada();
    return idade !== null && idade < 18;
  });

  private readonly perfisApi = inject(PERFIS_API);
  private readonly destroyRef = inject(DestroyRef);
  private carga?: Subscription;
  readonly erro = signal('');
  readonly carregando = signal(false);
  readonly carregado = signal(false);
  readonly salvando = signal(false);
  readonly papelAtual = computed(() => 'Acesso por permissões');
  readonly mostrarResponsavel = computed(() => this.isMenor() || this.responsavelExistente());
  private readonly responsavelExistente = signal(false);
  readonly pastorais = signal<Pastoral[]>([]);
  readonly podeReutilizarPessoa = computed(() =>
    pode(this.authService.currentUser(), 'acessos.gerenciar'),
  );
  readonly pessoas = signal<PessoaParaMembro[]>([]);
  readonly pessoaSelecionada = signal<PessoaParaMembroDetalhe | null>(null);
  readonly carregandoPessoa = signal(false);
  pessoaId = 0;
  private cargaPessoa?: Subscription;

  selecionarPessoa(id: number) {
    this.cargaPessoa?.unsubscribe();
    this.pessoaId = id;
    this.pessoaSelecionada.set(null);
    this.erro.set('');
    this.formMembro.patchValue({
      nome: '',
      dataNascimento: '',
      telefone: '',
      nomeResponsavel: '',
      dataNascimentoResponsavel: '',
      telefoneResponsavel: '',
    });
    this.formMembro
      .get('nome')!
      .setValidators(
        id
          ? [Validators.required]
          : [Validators.required, Validators.minLength(3), Validators.pattern(/\S/)],
      );
    this.formMembro.get('nome')!.updateValueAndValidity();
    if (!id) return;
    this.carregandoPessoa.set(true);
    this.cargaPessoa = this.membroService
      .pessoaDisponivel(id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.carregandoPessoa.set(false)),
      )
      .subscribe({
        next: (pessoa) => {
          this.pessoaSelecionada.set(pessoa);
          const digitos = pessoa.telefone.replace(/\D/g, '');
          const telefoneExibido =
            digitos.startsWith('55') && [12, 13].includes(digitos.length)
              ? digitos.slice(2)
              : pessoa.telefone;
          this.formMembro.patchValue({
            nome: pessoa.nome_completo,
            dataNascimento: pessoa.data_nascimento
              ? pessoa.data_nascimento.split('-').reverse().join('/')
              : '',
            telefone: telefoneFormatado(telefoneExibido),
          });
        },
        error: () => this.erro.set('Não foi possível carregar a Pessoa. Tente novamente.'),
      });
  }

  ngOnInit(): void {
    this.inicializarFormulario();
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const id = params.get('id');
      this.membroId = id ? Number(id) : null;
      this.modoEdicao = !!id;
      this.salvoComSucesso.set(false);
      this.submetido.set(false);
      this.carregar();
    });
  }

  carregar(): void {
    this.carga?.unsubscribe();
    this.cargaPessoa?.unsubscribe();
    this.pessoaId = 0;
    this.pessoaSelecionada.set(null);
    this.erro.set('');
    this.carregado.set(false);
    this.nomeMembro.set('');
    if (
      !pode(
        this.authService.currentUser(),
        this.modoEdicao ? 'membros.editar' : 'membros.cadastrar',
      )
    ) {
      this.erro.set('Você não tem permissão para cadastrar ou editar membros.');
      return;
    }
    if (this.modoEdicao && (!Number.isInteger(this.membroId) || this.membroId! <= 0)) {
      this.erro.set('Cadastro não encontrado.');
      return;
    }
    this.carregando.set(true);
    this.carga = forkJoin({
      pastorais: this.perfisApi.pastorais(),
      membro: this.membroId ? this.membroService.obterPorId(this.membroId) : of(null),
      pessoas:
        !this.modoEdicao && this.podeReutilizarPessoa()
          ? this.membroService.pessoasDisponiveis()
          : of([]),
    })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.carregando.set(false)),
      )
      .subscribe({
        next: ({ pastorais, membro, pessoas }) => {
          this.pessoas.set(pessoas);
          const user = this.authService.currentUser();
          this.pastorais.set(
            pastorais.filter((p) =>
              pode(user, this.modoEdicao ? 'membros.editar' : 'membros.cadastrar', p.id),
            ),
          );
          if (membro) {
            this.nomeMembro.set(membro.nome);
            this.responsavelExistente.set(!!membro.responsavel);
            this.formMembro.patchValue({
              nome: membro.nome,
              dataNascimento: membro.data_nascimento
                ? membro.data_nascimento.split('-').reverse().join('/')
                : '',
              pastoral: membro.pastoral_id,
              telefone: telefoneFormatado(membro.telefone),
              nomeResponsavel: membro.responsavel?.nome ?? '',
              dataNascimentoResponsavel: membro.responsavel?.data_nascimento
                ? membro.responsavel.data_nascimento.split('-').reverse().join('/')
                : '',
              telefoneResponsavel: telefoneFormatado(membro.responsavel?.telefone),
            });
          } else {
            this.formMembro.get('pastoral')!.setValue(this.pastorais()[0]?.id ?? null);
          }
          this.carregado.set(true);
        },
        error: () =>
          this.erro.set('Não foi possível carregar os dados do cadastro. Tente novamente.'),
      });
  }

  private inicializarFormulario(): void {
    this.formMembro = this.fb.group({
      nome: ['', [Validators.required, Validators.minLength(3), Validators.pattern(/\S/)]],
      dataNascimento: ['', [Validators.required, dataNascimentoValidator]],
      pastoral: [null as number | null, [Validators.required]],
      telefone: [''],
      // Responsável Legal (dinâmico)
      nomeResponsavel: [''],
      dataNascimentoResponsavel: [''],
      telefoneResponsavel: [''],
    });

    // Monitora data de nascimento para calcular maioridade
    this.formMembro
      .get('dataNascimento')
      ?.valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((valor) => {
        this.atualizarCalculoMaioridade(valor);
      });

    for (const campo of ['nomeResponsavel', 'dataNascimentoResponsavel', 'telefoneResponsavel']) {
      this.formMembro
        .get(campo)!
        .valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe(() => this.atualizarValidadoresResponsavel(this.isMenor()));
    }
    // Aplica regras de validação inicial
    this.atualizarValidadoresResponsavel(this.isMenor());
  }

  private atualizarCalculoMaioridade(dataStr: string): void {
    const idade = this.membroService.calcularIdade(dataStr);
    this.idadeCalculada.set(idade);
    this.atualizarValidadoresResponsavel(this.isMenor());
  }

  private atualizarValidadoresResponsavel(menorDeIdade: boolean): void {
    this.responsavelExistente.set(
      ['nomeResponsavel', 'dataNascimentoResponsavel', 'telefoneResponsavel'].some(
        (c) => !!this.formMembro.get(c)?.value,
      ),
    );
    const ctrlNomeResp = this.formMembro.get('nomeResponsavel');
    const ctrlDataNascResp = this.formMembro.get('dataNascimentoResponsavel');
    const ctrlTelResp = this.formMembro.get('telefoneResponsavel');
    const ctrlTelefone = this.formMembro.get('telefone');

    if (menorDeIdade) {
      // Para menores de 18 anos: telefone próprio é opcional (menor sem celular)
      ctrlTelefone?.setValidators([Validators.pattern(/^(?:\(\d{2}\) \d{4,5}-\d{4})?$/)]);

      // Responsável legal é obrigatório
      ctrlNomeResp?.setValidators([
        Validators.required,
        Validators.minLength(3),
        Validators.pattern(/\S/),
      ]);
      ctrlDataNascResp?.setValidators([Validators.required, dataNascimentoValidator]);
      ctrlTelResp?.setValidators([
        Validators.required,
        Validators.pattern(/^\(\d{2}\) \d{4,5}-\d{4}$/),
      ]); // (XX) XXXXX-XXXX
    } else {
      // Para maiores de 18 anos: telefone próprio é obrigatório
      ctrlTelefone?.setValidators([
        Validators.required,
        Validators.pattern(/^\(\d{2}\) \d{4,5}-\d{4}$/),
      ]);

      const preenchido = [
        'nomeResponsavel',
        'dataNascimentoResponsavel',
        'telefoneResponsavel',
      ].some((c) => !!this.formMembro.get(c)?.value);
      ctrlNomeResp?.setValidators(
        preenchido ? [Validators.required, Validators.minLength(3), Validators.pattern(/\S/)] : [],
      );
      ctrlDataNascResp?.setValidators(
        preenchido ? [Validators.required, dataNascimentoValidator] : [],
      );
      ctrlTelResp?.setValidators(
        preenchido ? [Validators.required, Validators.pattern(/^\(\d{2}\) \d{4,5}-\d{4}$/)] : [],
      );
    }

    ctrlTelefone?.updateValueAndValidity({ emitEvent: false });
    ctrlNomeResp?.updateValueAndValidity({ emitEvent: false });
    ctrlDataNascResp?.updateValueAndValidity({ emitEvent: false });
    ctrlTelResp?.updateValueAndValidity({ emitEvent: false });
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

    if (this.mostrarResponsavel()) {
      if (f.get('nomeResponsavel')?.invalid) {
        erros.push('Informe o nome do responsável legal.');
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
        erros.push('Informe um telefone válido do responsável legal.');
      }
    }
    if (f.get('telefone')?.invalid) {
      erros.push(
        this.isMenor()
          ? 'Informe um telefone válido do membro ou deixe o campo vazio.'
          : 'Telefone/WhatsApp é obrigatório e deve ter DDD.',
      );
    }

    if (f.get('pastoral')?.invalid) erros.push('Selecione uma pastoral.');
    return erros;
  }

  onSubmit(): void {
    if (
      !this.carregado() ||
      this.carregandoPessoa() ||
      (this.pessoaId > 0 && !this.pessoaSelecionada()) ||
      this.salvando() ||
      this.salvoComSucesso() ||
      !pode(
        this.authService.currentUser(),
        this.modoEdicao ? 'membros.editar' : 'membros.cadastrar',
      )
    )
      return;
    this.submetido.set(true);
    if (this.formMembro.invalid) {
      this.formMembro.markAllAsTouched();
      return;
    }
    const v = this.formMembro.value;
    const dados: MembroEscrita = {
      ...(this.pessoaSelecionada()
        ? {
            pessoa_id: this.pessoaSelecionada()!.id,
            pessoa_version: this.pessoaSelecionada()!.version,
          }
        : {}),
      nome: v.nome.trim(),
      data_nascimento: nascimentoISO(v.dataNascimento)!,
      pastoral_id: Number(v.pastoral),
      telefone: this.pessoaSelecionada()?.telefone || v.telefone,
      ...(v.nomeResponsavel?.trim()
        ? {
            responsavel: {
              nome: v.nomeResponsavel.trim(),
              telefone: v.telefoneResponsavel,
              data_nascimento: nascimentoISO(v.dataNascimentoResponsavel)!,
            },
          }
        : {}),
    };
    this.salvando.set(true);
    this.erro.set('');
    const request = this.membroId
      ? this.membroService.atualizar(this.membroId, dados)
      : this.membroService.cadastrar(dados);
    request
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.salvando.set(false)),
      )
      .subscribe({
        next: () => {
          this.salvoComSucesso.set(true);
          this.toast.success(
            this.modoEdicao
              ? 'Alterações salvas.'
              : this.homologaDireto()
                ? 'Membro cadastrado.'
                : 'Cadastro enviado para homologação.',
          );
          // Depois de salvar, volta sozinho: edição para o perfil, cadastro para a lista.
          void this.router.navigate(this.membroId ? ['/membros', this.membroId] : ['/membros']);
        },
        error: (e: unknown) =>
          this.erro.set(
            e instanceof HttpErrorResponse && e.status === 409 && this.pessoaId
              ? 'A Pessoa foi alterada. Recarregue os dados antes de salvar.'
              : 'Não foi possível salvar. Confira os dados e tente novamente.',
          ),
      });
  }

  /** Pároco e Admin homologam ao cadastrar: não há "enviar ao pároco". */
  homologaDireto(): boolean {
    return pode(
      this.authService.currentUser(),
      'membros.homologar',
      Number(this.formMembro.get('pastoral')?.value),
    );
  }
  textoSalvar(): string {
    if (this.modoEdicao) return 'Salvar alterações';
    return this.homologaDireto() ? 'Salvar' : 'Salvar e enviar para homologação';
  }

  voltar(): void {
    this.router.navigate(['/membros']);
  }
}

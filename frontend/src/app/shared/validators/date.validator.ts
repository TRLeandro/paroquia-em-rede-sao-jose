import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

/**
 * Validador para datas de nascimento (suporta dd/mm/aaaa e yyyy-mm-dd).
 * Rejeita datas incompletas, dias/meses inexistentes no calendário (ex.: 31/02/2014)
 * e datas no futuro.
 */
export const dataNascimentoValidator: ValidatorFn = (
  control: AbstractControl
): ValidationErrors | null => {
  const valor = control.value;
  if (!valor || typeof valor !== 'string' || !valor.trim()) {
    return null; // Delega obrigatoriedade ao Validators.required
  }

  const str = valor.trim();
  let dia = 0;
  let mes = 0; // 0-indexed para o construtor Date
  let ano = 0;

  const regexBr = /^(\d{2})\/(\d{2})\/(\d{4})$/;
  const regexIso = /^(\d{4})-(\d{2})-(\d{2})$/;

  if (regexBr.test(str)) {
    const match = str.match(regexBr)!;
    dia = parseInt(match[1], 10);
    mes = parseInt(match[2], 10) - 1;
    ano = parseInt(match[3], 10);
  } else if (regexIso.test(str)) {
    const match = str.match(regexIso)!;
    ano = parseInt(match[1], 10);
    mes = parseInt(match[2], 10) - 1;
    dia = parseInt(match[3], 10);
  } else {
    return { dataInvalida: 'Data deve estar no formato dd/mm/aaaa.' };
  }

  if (ano < 1900) {
    return { dataInvalida: 'Ano deve ser a partir de 1900.' };
  }

  const data = new Date(ano, mes, dia);
  if (
    data.getFullYear() !== ano ||
    data.getMonth() !== mes ||
    data.getDate() !== dia
  ) {
    return { dataInexistente: 'Data informada não existe no calendário.' };
  }

  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);
  data.setHours(0, 0, 0, 0);

  if (data > hoje) {
    return { dataFutura: 'A data de nascimento não pode estar no futuro.' };
  }

  return null;
};

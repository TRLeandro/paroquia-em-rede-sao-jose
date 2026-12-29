export function nascimentoISO(value: string | null | undefined): string | null {
  if (!value) return null;
  const br = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
  const iso = br ? `${br[3]}-${br[2]}-${br[1]}` : value;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const [ano, mes, dia] = iso.split('-').map(Number);
  const date = new Date(ano, mes - 1, dia);
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);
  return ano >= 1900 &&
    date.getFullYear() === ano &&
    date.getMonth() === mes - 1 &&
    date.getDate() === dia &&
    date <= hoje
    ? iso
    : null;
}
export function idade(value: string | null | undefined): number | null {
  const iso = nascimentoISO(value);
  if (!iso) return null;
  const [ano, mes, dia] = iso.split('-').map(Number);
  const hoje = new Date();
  return (
    hoje.getFullYear() -
    ano -
    (hoje.getMonth() + 1 < mes || (hoje.getMonth() + 1 === mes && hoje.getDate() < dia) ? 1 : 0)
  );
}
export function telefoneFormatado(value: string | undefined | null): string {
  const digits = (value ?? '').replace(/\D/g, '');
  if (digits.length !== 10 && digits.length !== 11) return value ?? '';
  return `(${digits.slice(0, 2)}) ${digits.slice(2, -4)}-${digits.slice(-4)}`;
}

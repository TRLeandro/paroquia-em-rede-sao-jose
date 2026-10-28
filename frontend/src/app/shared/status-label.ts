export function statusLabel(value: string | null | undefined): string {
  return (
    (
      {
        EM_ELABORACAO: 'Em elaboração',
        HOMOLOGADO: 'Homologado',
        RASCUNHO: 'Rascunho',
        EM_COLETA: 'Em coleta',
        EM_MONTAGEM: 'Em montagem',
        AGUARDANDO_PAROCO: 'Aguardando pároco',
        PUBLICADA: 'Publicada',
      } as Record<string, string>
    )[value ?? ''] ?? 'Ainda não iniciado'
  );
}

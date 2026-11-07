export function statusLabel(value: string | null | undefined): string {
  return (
    (
      {
        EM_ELABORACAO: 'Em elaboração',
        HOMOLOGADO: 'Homologado',
        RASCUNHO: 'Rascunho',
        EM_COLETA: 'Em coleta',
        EM_MONTAGEM: 'Em montagem',
        AGUARDANDO_APROVACAO: 'Aguardando aprovação',
        PUBLICADA: 'Publicada',
      } as Record<string, string>
    )[value ?? ''] ?? 'Ainda não iniciado'
  );
}

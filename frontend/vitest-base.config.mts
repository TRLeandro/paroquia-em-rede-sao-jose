import { defineConfig } from 'vitest/config';

// Lido pelo builder do Angular (angular.json > test > runnerConfig).
// Os testes que montam telas inteiras compilam componentes na primeira execução;
// em máquina carregada isso passa dos 5 s padrão, então damos mais folga.
export default defineConfig({
  test: {
    testTimeout: 20000,
  },
});

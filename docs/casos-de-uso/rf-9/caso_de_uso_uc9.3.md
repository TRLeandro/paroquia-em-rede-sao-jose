# Casos de Uso Expandido

> Atualizado em 05/11/2026 para refletir o sistema implementado. Referências: [diagrama de classes](../../diagramas/administrativo.plantuml) e [contratos](../../contracts/).

### [UC9.3] - [Importar o Calendário Litúrgico]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC9.3 |
| **Nome** | Importar o Calendário Litúrgico |
| **Ator Principal** | Administrador |
| **Atores Secundários / Interessados** | Pároco |
| **Pré-condições** | 1. O ator é Administrador.<br>2. Tem o arquivo .ics do ano (GCatholic, Brasil). |
| **Pós-condições (Sucesso)** | 1. As celebrações do ano ficam gravadas, com a padrão de cada dia marcada.<br>2. A grade de Missas e a geração passam a usar as celebrações. |

---

#### Fluxo Principal (Caminho Feliz)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | Em Configurações, no painel Calendário litúrgico, clica em Importar calendário. | Abre o pop-up de envio. |
| **2** | Escolhe o arquivo .ics. | Mostra a prévia: ano, dias, celebrações, dias com opções e contagem por cor. |
| **3** | Clica em Importar. | Grava e atualiza a lista de anos importados. |

---

#### Fluxos Alternativos e Extensões

| Identificador | Condição / Ponto de Extensão | Sequência de Ações |
| :---: | :--- | :--- |
| **3a** | **Ano já importado** | Avisa e substitui as celebrações do ano, mantendo as que já estão em missas. As missas não mudam. |

---

#### Fluxos de Exceção

| Identificador | Ponto de Falha / Causa | Ação do Sistema / Resolução |
| :---: | :--- | :--- |
| **2a** | **Arquivo inválido, acima de 2 MB ou com mais de um ano** | Mostra o erro e não importa. |

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :--- | :--- |
| **RN-69** | Regra de Negócio | A cor vem do arquivo; Domingo III do Advento e IV da Quaresma ficam rosa. |
| **RN-70** | Regra de Negócio | Celebração padrão do dia: solenidade > festa > domingo > memória > dia comum > memória facultativa. O padrão é escolhido entre as opções da nova importação. |
| **RN-71** | Regra de Negócio | Só o Administrador importa; Pároco e Admin escolhem a celebração de cada missa. |

---

Reimportar preserva as celebrações vinculadas a missas. Se também estiverem no novo
arquivo, atualiza cor, grau e tipo; as missas existentes não mudam. Importações do
mesmo ano são serializadas e data/nome é único no banco.

Celebrações são opções do dia; a missa pode usar outra opção ou ser personalizada (UC 4.2 e 4.3).

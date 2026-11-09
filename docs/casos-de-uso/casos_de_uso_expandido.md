# Casos de Uso Expandido

> Modelo usado nos casos de uso de `rf-1/` a `rf-9/`.

### [UC00] - [Nome do Caso de Uso]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC00 |
| **Nome** | [Nome claro e no infinitivo, ex: Cadastrar Membro] |
| **Ator Principal** | [Ex: Usuário com a permissão específica, titular por link] |
| **Atores Secundários / Interessados** | [Ex: Sistema de E-mail, membro, responsável] |
| **Pré-condições** | 1. O usuário deve estar autenticado no sistema.<br>2. O usuário deve possuir a permissão da ação e o alcance necessário. |
| **Pós-condições (Sucesso)** | [Estado do sistema após a conclusão com sucesso, ex: Registro salvo e e-mail de confirmação enviado.] |

---

#### Fluxo Principal (Caminho Feliz)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | O [Ator] navega até o menu [X] e clica em [Novo/Adicionar]. | O sistema exibe o formulário de cadastro com os campos obrigatórios. |
| **2** | O [Ator] preenche os campos requeridos ([Campo A], [Campo B]) e clica em "Salvar". | O sistema valida os dados inseridos. |
| **3** |: | O sistema persiste as informações no banco de dados. |
| **4** |: | O sistema exibe mensagem de sucesso e redireciona para a tela de listagem. |

---

#### Fluxos Alternativos e Extensões

| Identificador | Condição / Ponto de Extensão | Sequência de Ações |
| :---: | :--- | :--- |
| **2a** | **[Nome do Fluxo Alternativo]**<br>*(Ex: O ator seleciona categoria diferente)* | 1. O [Ator] seleciona a opção [Y].<br>2. O sistema exibe campos adicionais específicos.<br>3. Continua no passo 2 do Fluxo Principal. |
| ***a** | **Cancelamento da Operação**<br>*(Pode ocorrer a qualquer momento)* | 1. O [Ator] clica em "Cancelar".<br>2. O sistema descarta os dados preenchidos.<br>3. O sistema retorna para a tela inicial sem gravar alterações.<br>4. O caso de uso é encerrado. |

---

#### Fluxos de Exceção

| Identificador | Ponto de Falha / Causa | Ação do Sistema / Resolução |
| :---: | :--- | :--- |
| **2b** | **Campos obrigatórios em branco ou inválidos** *(passo 2)* | 1. O sistema identifica inconsistências.<br>2. O sistema exibe mensagens de erro destacando os campos com pendência.<br>3. O sistema permanece na mesma tela para correção do [Ator]. |
| **3a** | **Falha de comunicação com o banco de dados** *(passo 3)* | 1. O sistema registra o log de erro.<br>2. O sistema exibe: *"Erro interno ao salvar. Tente novamente mais tarde."*<br>3. O caso de uso termina em falha sem persistir dados. |

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :---: | :--- |
| **RN-01** | Regra de Negócio | [Ex: O CPF deve ser único por paroquiano cadastrado.] |
| **RN-02** | Regra de Negócio | [Ex: Aprovar exige a permissão específica; indicar se o alcance é global ou por pastoral.] |
| **RNF-01** | Requisito Não Funcional | [Ex: Tempo de resposta do salvamento não deve exceder 2 segundos.] |
| **RNF-02** | Requisito Não Funcional | [Ex: Em conformidade com a LGPD para dados sensíveis.] |

---

## Segurança da própria conta (08/11/2026)

Qualquer titular autenticado, inclusive sem permissões de gestão, pode abrir Segurança da conta no menu do usuário (/seguranca), consultar apenas suas sessões, encerrar as demais e remover todos os navegadores confiáveis. Alterações exigem identidade confirmada nos últimos cinco minutos; cancelar a confirmação não altera dados. Remover confiança não encerra sessões já abertas. Sessões encerram após 30 minutos sem clicar em controles/navegar, com aviso aos 28 minutos; consultas automáticas não renovam. Contrato: [autenticação](../contracts/frontend-auth.md#reforço-de-autenticação-08112026).

```mermaid
sequenceDiagram
    actor Titular
    participant Interface
    participant API
    Titular->>Interface: Abre Segurança da conta
    Interface->>API: GET auth/seguranca
    API-->>Interface: Somente sessões e contagem próprias
    Titular->>Interface: Seleciona a sessão para encerrar
    Interface->>API: POST auth/seguranca
    alt Confirmação recente vencida
        API-->>Interface: 403 confirmacao_necessaria
        Interface->>Titular: Solicita senha e código quando habilitado
        Titular->>Interface: Confirma identidade ou cancela
        Interface->>API: POST auth/confirmar (se confirmou)
        API-->>Interface: Identidade confirmada ou desafio MFA
        Interface->>API: Repete operação somente após confirmação completa
    end
    API-->>Interface: Confirma revogação
```

Revisão de /seguranca: o titular escolhe Encerrar sessão na linha do acesso desejado, confirma identidade quando solicitado e a API revoga somente esse acesso. As demais sessões permanecem válidas. Sair na sessão atual usa logout. A tela não exibe mais a gestão de navegadores confiáveis; operações antigas da API permanecem compatíveis.

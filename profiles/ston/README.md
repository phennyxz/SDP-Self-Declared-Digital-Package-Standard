# STON — perfil musical SDP 0.1

**Estado:** proposta experimental para revisão, 21/12/2026. 
**Extensão convencional:** `.ston`. **Perfil:** `org.scripton.ston`, versão `0.1`.
**Base:** [SDP Core 0.1](../../spec/core-0.1.md).
A linguagem é definida exclusivamente pela [especificação Scripton](https://github.com/phennyxz/scripton); este perfil não altera sua gramática.

## 1. Finalidade

STON é um contêiner ZIP SDP especializado em intercâmbio de composição musical escrita em Scripton, não um codec de áudio, um novo dialeto musical nem um executável. A fonte textual independente continua sendo utilizável fora do pacote (`.scripton` por convenção deste perfil). A extensão não implica conformidade nem registro oficial de MIME.

Três versões são independentes: SDP Core, perfil STON e revisão da linguagem. `sdp.json.version` é uma quarta versão, a da obra/pacote. Não presumir compatibilidade a partir de nomes ou extensões.

## 2. Estrutura normativa experimental

Aplicam-se integralmente os MUST do Core, incluindo ZIP, nomes, inventário SHA-256, limites e assinatura Ed25519 opcional.

```text
composicao.ston
├── sdp.json
├── integrity.json
├── signature.json          (opcional)
└── payload/
    ├── composicao.scripton (fonte principal; nome exemplificativo)
    ├── resources/         (opcional)
    └── renders/           (opcional)
```

As pastas acima são convenções de caminho, não entradas ZIP de diretório. O manifesto MUST declarar `kind: "music"` e exatamente um item com ID `org.scripton.ston` em `profiles`. Sua versão MUST ser `0.1` para conformidade com esta revisão. Configuração:

| Campo | Obrigatório | Semântica |
|---|---|---|
| `entry` | sim | Path de uma fonte Scripton principal, regular, UTF-8 estrito sem BOM, inventariada, sob `payload/`, com sufixo `.scripton` |
| `languageVersion` | sim | Identificador de revisão da linguagem, ex.: `0.1-alpha` |
| `languageRevision` | sim | SHA Git completo lowercase de 40 hex do commit da especificação Scripton utilizado |
| `resources` | não (default []) | Lista de recursos complementares descritos abaixo |

Não há outros campos de configuração neste perfil 0.1. A revisão permite resolver a referência normativa mesmo quando o nome alpha permanece igual. Consumidores MUST distinguir revisão desconhecida de fonte inválida e MUST NOT interpretar silenciosamente com gramática incompatível. Não é necessário acesso online para consumir uma revisão local reconhecida.

A fonte é a autoridade sobre a estrutura e a duração musical nominal. A configuração não define andamento, altura, sintaxe ou técnica. Não se inventam atributos musicais ausentes. Metadados gerais (título, autoria declarada, licença, descrição) usam os campos existentes do SDP. A assinatura não comprova autoria jurídica.

## 3. Recursos complementares

Cada objeto de `resources` tem exatamente `path`, `role` e `mediaType`, todos strings não vazias. O path MUST estar sob `payload/`, apontar para um arquivo regular inventariado, não ser o entry e ser único. `role` pode ser `instrument`, `sample`, `lyrics`, `metadata`, `render`, `project`, `attachment`. `mediaType` declara a mídia, não certifica o conteúdo. Todos os outros arquivos de payload MUST estar declarados na lista; não são admitidos arquivos fora de payload além dos três arquivos de controle.

- Instrumentos/timbres, amostras, parâmetros de síntese, documentos de letra, mixer, arranjos, projetos dos editores e renders podem acompanhar a fonte. Um render WAV/OGG não substitui a fonte e é uma realização derivada, não a estrutura normativa.
- A versão 0.1 transporta esses dados como recursos opacos, sem padronizar associação instrumental U/u, alinhamento de letras, automação de mixer, esquema de projeto multi-faixa ou fidelidade de síntese. Esses contratos exigem revisão/perfil posterior. Nenhum recurso autoriza execução de código.
- Todo recurso necessário ao perfil deve estar dentro do pacote; uma URL em metadados é informativa, não dependência nem autorização de rede. A ausência de render ou de recursos é válida. Reprodução acústica idêntica em diferentes motores não é garantida. Recursos que um leitor não entende devem ser diagnosticados; editores que reexportam MUST preservá-los ou pedir consentimento explícito antes de descartá-los.

## 4. Verificação e segurança

1. Confirmar conformidade Core (incluindo inventário) antes de interpretar conteúdo ou extrair para disco.
2. Identificar o perfil e validar configuração, referências, declaração integral de payload e codificação da fonte. Não inferir entrada por extensão.
3. Resolver a revisão declarada e validar a estrutura musical com um interpretador correspondente: distinguir pacote inválido, revisão não suportada e fonte musical inválida. Validade de interpretação acústica é separada.
4. Verificar assinatura opcional conforme SDP; aplicar reconhecimento de chave e política do recebedor separadamente. Uma alteração na fonte ou recurso invalida o inventário original; reexportar exige recalcular inventário e remover assinatura obsoleta ou assinar novamente.
5. Recursos são dados não confiáveis: limitar ZIP, profundidade/expansão de árvores, repetições e tempo de interpretação; não executar JS, HTML ativo, scripts, macros, plugins ou binários do pacote, nem buscar URLs automaticamente. Validar tipo e tamanho antes de decodificar mídia; limites de decoder, reprodução e volume são responsabilidade do host.

## 5. Conformidade e exemplos

[Exemplo mínimo editável](../../examples/ston/sdp.json) com uma fonte original de demonstração. O pacote pode ser gerado por `node tools/build-example.mjs ston` e verificado estruturalmente por `node tools/verify-sdp.mjs examples/minimal.ston` ou, incluindo o perfil, por `node tools/verify-ston.mjs examples/minimal.ston`.

| Caso | Resultado esperado |
|---|---|
| Fonte + manifesto + inventário, sem recursos/assinatura | Core e STON válidos; assinatura ausente |
| Fonte e recursos inventariados/declarados | STON válido, compatibilidade de reprodução separada |
| ZIP genérico renomeado para .ston, sem perfil | Não STON |
| Entry inexistente ou apontando a render | STON inválido |
| Perfil repetido, campo extra, revisão malformada | STON inválido |
| Recurso não declarado, path repetido ou fora de payload | STON inválido |
| Fonte não UTF-8, BOM ou vazia | STON inválido |
| Revisão de linguagem bem formada, mas desconhecida | Incompatível para aquele interpretador |
| Fonte UTF-8 com sintaxe musical inválida | Estrutura de pacote pode ser válida; documento musical inválido |
| Hash divergente | Core inválido; não interpretar |
| Assinatura ausente | Core permite; política decide |

`npm test` contém testes de empacotamento e configuração de referência; não é homologação de interpretador musical, decoder ou segurança de produção.

## 6. Integração pretendida (não normativa)

Caixa e Capela exportam/importam STON preservando a fonte; Batuta pode transportar dados de arranjo; Atril e NOTAL leem a entrada musical; Azimute pode receber STON como recurso de cena; jogos podem executar a fonte por um sintetizador confiável ou usar um render. COVIL Wallet pode assinar/verificar pelo mesmo domínio SDP, sem criar um algoritmo criptográfico STON. Cada consumidor precisa implementar explicitamente o perfil.

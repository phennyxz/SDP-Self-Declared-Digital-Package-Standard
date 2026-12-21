# STON — perfil SDP de projeto musical 0.1

**Estado:** proposta experimental para revisão, 21/12/2026. 
**Extensão convencional:** `.ston`. **Perfil:** `org.scripton.ston`, versão `0.1`.
**Base:** [SDP Core 0.1](../../spec/core-0.1.md).

## 1. Finalidade e fronteiras

STON é um formato de projeto musical portátil, multitrilha, em um contêiner ZIP SDP. A unidade de intercâmbio é o projeto, não uma fonte isolada nem um render de áudio. Um projeto de uma trilha é um caso particular. A linguagem [Scripton](https://github.com/phennyxz/scripton) define exclusivamente a notação musical; STON define empacotamento, organização, vinculação e sincronização de fontes, instrumentos e recursos. Não altera gramática, semântica ou repositório da linguagem. Uma fonte textual `.scripton` continua independente. A extensão não implica registro oficial de MIME.

As versões de Core, perfil STON, linguagem e obra (`sdp.json.version`) são independentes.

## 2. Estrutura normativa experimental

Aplicam-se integralmente todos os MUST do Core, inclusive ZIP, paths, inventário SHA-256, limites e assinatura Ed25519 opcional.

```text
composicao.ston
├── sdp.json
├── integrity.json
├── signature.json           (opcional)
└── payload/
    ├── project.json
    ├── tracks/
    │   ├── melodia.scripton
    │   └── acompanhamento.scripton
    ├── instruments/
    │   └── instrumento.json (opcional)
    └── resources/           (opcional)
```

Paths internos são relativos ao ZIP, não ao project.json. Os nomes de pastas são convenções, não entradas ZIP de diretório. O manifesto MUST declarar `kind: "music"` e exatamente um perfil `org.scripton.ston` versão `0.1`. Seu config tem exatamente:

| Campo | Obrigatório | Semântica |
|---|---|---|
| `project` | sim | Path de arquivo JSON de projeto inventariado, sob `payload/`, com extensão `.json` |
| `languageVersion` | sim | Revisão declarada da linguagem, ex.: `0.1-alpha` |
| `languageRevision` | sim | SHA Git completo lowercase de 40 hex do commit da especificação Scripton |
| `resources` | não (default []) | Lista de recursos complementares (seção 4) |

Não há mais uma fonte principal obrigatória; o projeto é a entrada. A revisão de linguagem é comum às fontes nesta versão. Uma revisão desconhecida não é sinônimo de fonte inválida; não interpretar silenciosamente com gramática incompatível, nem exigir rede para revisão já reconhecida localmente.

## 3. Documento de projeto

JSON UTF-8 estrito, sem BOM ou chaves duplicadas. O objeto MUST conter `tracks` (lista não vazia) e pode conter `master` (mixer geral). Não há outros campos nesta revisão.

```json
{
  "tracks": [
    {
      "id": "melodia",
      "name": "Melodia",
      "source": "payload/tracks/melodia.scripton",
      "offset": "0",
      "instrument": "payload/instruments/instrumento.json",
      "mix": {"gain": 1, "pan": 0, "mute": false}
    },
    {
      "id": "acompanhamento",
      "name": "Acompanhamento",
      "source": "payload/tracks/acompanhamento.scripton",
      "offset": "1/2"
    }
  ],
  "master": {"gain": 1}
}
```

### Trilhas e sincronização

- Cada trilha MUST conter `id` (identificador único no projeto, regex `^[a-z0-9][a-z0-9_-]*$`), `name` (texto não vazio), `source` (path inventariado sob payload, sufixo .scripton, UTF-8 estrito sem BOM, fonte não vazia) e `offset` (segundos racionais exatos não negativos, string de inteiro decimal sem sinal ou fração com denominador inteiro positivo, sem zeros à esquerda, ex.: "0", "2", "1/2"). Frações equivalentes têm mesma posição nominal. Não converter prematuramente para ponto flutuante.
- Altura, posição e duração de cada evento são determinados pela fonte: cada trilha começa na posição `offset` da origem comum; os eventos internos seguem a resolução nominal Scripton. Trilhas se sobrepõem; a ordem na lista é de apresentação, não concatenação musical. A duração nominal do projeto é o máximo de offset + duração nominal de cada fonte.
- BPM, UPM, métrica, intenção, expressão e técnicas permanecem na fonte. O projeto não impõe grade, BPM global nem reescreve durações. Se uma fonte não puder resolver tempo físico, o consumidor diagnostica incompatibilidade musical. Intenções temporais e realização acústica não alteram a posição nominal declarada.
- O mesmo arquivo fonte pode ser reutilizado em várias trilhas. A identidade local de cada trilha permanece distinta.
- Campos opcionais: `instrument` (path de recurso com role instrument), `attachments` (lista sem duplicatas de paths de recursos declarados), `mix` (ver abaixo). Somente esses campos são permitidos além dos quatro obrigatórios. A ausência de instrumento é válida para leitura/edição da notação; não autoriza inferir timbre normativo. Designações U/u internas são preservadas e não substituídas pela vinculação de projeto. Mapeamentos mais finos de U/u ficam para contrato posterior.

### Mixer

`mix` e `master` são objetos opcionais; aceitam somente `gain` (número JSON finito não negativo, linear; default 1), `pan` (número finito entre -1 e 1; default 0, esquerda/direita), `mute` (booleano; default false). São parâmetros de realização, não de semântica musical. A saída das trilhas alimenta o master. Limites, lei de pan e processamento acústico dependem do motor; não prometem saída idêntica. Efeitos por pista, EQ, automações, solos temporários e roteamento avançado ainda não são padronizados; preservar dados de editor como recursos opacos.

## 4. Recursos complementares e instrumentos

Cada item de `resources` tem exatamente `path`, `role` e `mediaType` (strings não vazias). O path MUST ser único, sob payload, regular, inventariado, distinto do projeto e das fontes. Roles: instrument, sample, lyrics, metadata, render, project, attachment. `project` como role denota somente dados opacos de editor; não substitui o documento principal indicado em config.project. O union de projeto, fontes referenciadas e recursos MUST cobrir todo o payload; nenhum outro arquivo é permitido fora dele além dos controles SDP.

Instrumentos são dados separados e reutilizáveis: vários tracks podem apontar ao mesmo recurso sem duplicar sua definição. O perfil garante referência e transporte, não define ainda o schema universal de timbre, sintetizador, banco vocal, alinhamento textual/fonético ou efeitos. Recursos `lyrics` e `sample` podem ser associados via attachments; um render é derivado, não substitui as fontes. Definições opacas precisam ser reconhecidas pelo consumidor antes de realizar som.

Dependências necessárias devem estar dentro do pacote e redistribuíveis; não incorporar recursos/licenças de terceiros sem autorização. Se um instrumento não puder ser distribuído, não inventar equivalência nem declarar reprodução autocontida: diagnosticar indisponibilidade e permitir edição estrutural separada. URLs são apenas informativas, sem execução/download automático. Consumidor que reexporta MUST preservar conteúdo que não entende ou obter consentimento explícito antes de descarte. Autoria declarada e assinatura não comprovam autoria jurídica.

## 5. Validação, segurança e compatibilidade

1. Verificar SDP Core (ZIP, JSON, inventário, limites e assinatura, quando aplicável), antes de interpretar ou extrair. Reconhecimento de chave e aceitação permanecem separados.
2. Validar perfil, projeto, IDs, paths, offsets, mix, fontes e cobertura integral do payload.
3. Interpretar cada fonte por revisão reconhecida e verificar tempos nominais; relatar revisão não suportada, fonte inválida, instrumento indisponível ou recurso não reconhecido separadamente.
4. Reexportação recalcula inventário; remover assinatura obsoleta ou assinar de novo. Não executar scripts/macros/plugins/binários de recursos; limitar ZIP, expansão de árvores, repetição, decoders e volume. Não buscar URLs automaticamente.
5. Migração da proposta anterior baseada em entry (nunca publicada em main): gerar project.json com uma trilha, offset "0", apontando à fonte original; não tratar simples renomeação como conformidade.

## 6. Exemplo e testes

[Exemplo editável de duas trilhas](../../examples/ston/sdp.json), duas fontes distintas, instrumento compartilhado e início deslocado. Gerar com `node tools/build-example.mjs ston`, verificar Core com `node tools/verify-sdp.mjs examples/minimal.ston` e perfil com `node tools/verify-ston.mjs examples/minimal.ston`.

Testar: projeto de uma e várias trilhas; mesmas fontes/instrumentos compartilhados; offsets fracionários; mix; referência inexistente; ID duplicado; lista vazia; offset/mix inválido; arquivo de payload não declarado; UTF-8 inválido; perfil repetido; ZIP ou hash alterado; assinatura ausente permitida pelo Core. A suíte de referência verifica estrutura, não gramática musical, deduplicação de JSON (limitação do Core/protótipo), áudio, licitude ou segurança de produção.

## 7. Consumidores pretendidos (não normativo)

- Caixa: composição, instrumentos, mixer e exportação/importação sem perdas.
- Capela: trilhas vocais, letra, intenção/expressão e definições vocais, preservando trilhas não vocais.
- Saltim: contrato de interoperabilidade e pacote compartilhado; não impor implementação da linguagem nem motor de som.
- Batuta/Atril podem consumir o projeto futuramente. Azimute e jogos podem usar STON ou render conforme capacidade. Wallet usa assinatura SDP, sem domínio criptográfico novo.

A integração dos editores é uma entrega posterior. Não há alteração a fazer na especificação da linguagem Scripton.

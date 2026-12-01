# Implantação gradual sem interrupção

## Fase 0 - inventário

Catalogar URLs, hospedagens, responsáveis, aplicativos, ambientes e recursos sensíveis. Nenhuma aplicação é alterada.

## Fase 1 - observação

O SDK consulta o ClassClavis, mas uma negativa não bloqueia o usuário. A resposta contém `allowed: true`, `wouldAllow: false` e o motivo que teria causado o bloqueio.

## Fase 2 - piloto

Integrar ClassPuente e ClassNotlibro somente na sala laboratorial. Validar identidade Moodle, sincronização, impressão e indisponibilidade temporária.

## Fase 3 - autorização suave

Exibir avisos e corrigir cadastros. Concessões assinadas permanecem válidas por tempo curto para evitar interrupções durante falhas transitórias.

## Fase 4 - aplicação efetiva

Exigir licença apenas para operações sensíveis, como persistência, relatórios, publicação Moodle e administração. Conteúdo público continua legível quando possível.

## Fase 5 - expansão

Integrar uma ferramenta por vez. Cada migração possui ambiente de homologação, teste, versão semântica, plano de reversão e período de acompanhamento.

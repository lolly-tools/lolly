# Lolly e portais de marca

Você pode usar o Lolly com o portal de marca que sua organização já tem, como Bynder, Frontify, Marq ou Brandfolder. O portal guarda os ativos aprovados, e as pessoas criam os novos arquivos no Lolly. O Lolly Work acrescenta login, revisão e regras no seu próprio servidor.

_Posicionamento atualizado: 31 de outubro de 2026. Exemplo de recurso do fornecedor verificado: 28 de setembro de 2026._

<!--i:eti-folder-shared-->
## Mantenha seu portal existente

Um DAM existente pode continuar como a fonte oficial dos registros. Os conectores de catálogo do Lolly Work disponibilizam uma parte selecionada da biblioteca dele no Lolly, onde as pessoas criam novos arquivos sob as regras da organização. As restrições de origem suportadas pelo DAM e as regras de exposição do Lolly Work regem o acesso. A revisão da saída final é uma decisão separada.

[Use o Lolly com seu DAM existente](/info/use-with-dam.html) explica as responsabilidades e os limites. [A experiência da SUSE com o Brandfolder](/info/suse-brandfolder.html) registra uma integração bem-sucedida que apoiou a gestão de mudanças pelos administradores antes de uma migração planejada.

O propósito do Lolly é a [soberania de conteúdo](/info/content-sovereignty.html), incluindo o controle sobre a produção e a liberdade de escolher sistemas. Sua própria biblioteca e suas aprovações atendem a organizações que escolhem operar esses recursos por conta própria. [Lolly para fornecedores de DAM e parceiros de implementação](/info/dam-partners.html) descreve como o fluxo de trabalho conectado pode agregar valor a um sistema de registro oficial existente.

<!--i:eti-award-->
## O que um portal estabelecido faz melhor

Portais estabelecidos oferecem hospedagem gerenciada, suporte e amplos fluxos de gestão de recursos. O [DAM empresarial da Frontify](https://www.frontify.com/en/solution/enterprise-digital-asset-management) combina descoberta de recursos, controles de acesso, fluxos de aprovação e distribuição. A plataforma Lolly é mais recente. Suas cadeias de aprovação são sequenciais e não podem se ramificar arbitrariamente. [Status e roteiro do Lolly Work](/info/work-status.html) registra seus limites de implantação.

<!--i:eti-blend-->
## Onde eles se sobrepõem

Ambos cobrem recursos aprovados, templates bloqueados, controle de acesso, revisão e distribuição. O Lolly cria os arquivos. Templates, tokens de design e entradas permitidas definem o que alguém pode mudar, e a renderização pode ficar no dispositivo dessa pessoa. O Lolly Work adiciona identidade, armazenamento compartilhado, políticas, aprovações e relatórios em uma infraestrutura que a organização controla.

![O sistema de design ativo em Settings, mostrado como capa e páginas: as cores, a tipografia e os logotipos com que todas as ferramentas desenham](/info/shots/dashboard-brand.svg)

<!--i:eti-lolly-->
## O que Lolly e Lolly Work oferecem

| Necessidade | Lolly + Lolly Work |
|---|---|
| Login e provisionamento | Login único OIDC, vários provedores de identidade, provisionamento de usuários e associação a grupos via SCIM 2.0 e desativação de contas que revoga sessões existentes. Um provedor de identidade que só usa SAML pode se conectar por uma ponte OIDC, como o Keycloak. |
| Templates aprovados | O Lolly define as entradas editáveis do template; o Lolly Work aplica visibilidade por grupo e políticas de entrada que bloqueiam valores, restringem escolhas ou ocultam controles. |
| Biblioteca compartilhada de recursos | Uploads pertencentes à instância, coleções, metadados personalizados e catálogos com controle de acesso, além de conectores que leem bibliotecas existentes de DAM e armazenamento. |
| Revisão | Etapas ordenadas de aprovação, grupos de aprovadores elegíveis, regras de quórum e separação de funções; a revisão pode reger submissões ao catálogo e entregas a destinos da organização. |
| Histórico e disponibilidade de recursos | Versões e restauração de versões anteriores para recursos pertencentes à instância, retenção e suspensões de exclusão, disponibilidade agendada, expiração e revogação. Os provedores conectados mantêm seu próprio histórico de origem. |
| Licenças e créditos | O Lolly registra a licença de cada fonte que um arquivo usa e prepara os créditos devidos; [Direitos e créditos de criação](/info/creative-rights.html) explica o que ele registra e onde os créditos são escritos. Ele não obtém autorizações de uso. |
| Relatórios | Contagens de uso e download de recursos, atividade de ferramentas e exportação, painéis e um registro de auditoria. A atribuição de uso segue a política de telemetria da implantação; a configuração padrão de atribuição exige consentimento. |
| Distribuição | Links revogáveis com prazo de validade, coleções compartilhadas, acesso de convidados e entrega a destinos configurados da organização. |
| Uma página pública da marca | O Lolly gera uma [página da marca](/info/brand-page.html) estática, a partir do Lolly Design System Setup ou da linha de comando: logotipos, cores, tipografia, regras e exemplos para pessoas, com tokens, `DESIGN.md` e skills para agentes. Você hospeda a pasta ou um administrador ativa a [hospedagem de página da marca](/info/work-design-system-administration.html#host-a-brand-page) no Lolly Work, que vem desativada por padrão. |

[Catálogo e conteúdo](/info/work-catalog.html), [Aprovações](/info/work-approvals.html) e [Política e governança](/info/work-governance.html) descrevem esses recursos e sua configuração.

<!--i:eti-checklist-->
## Avalie o fluxo de trabalho combinado

Use [a sequência de produção de cartões de evento](/info/dam-production.html) para testar o acesso às fontes, as edições permitidas, a revisão da saída e a entrega com sua própria biblioteca. [O que roda onde](/info/compare.html#what-runs-where) lista os limites comuns a todas as comparações. Uma conexão com uma fonte, por si só, não estabelece parceria com o fornecedor nem qualificação para cada tenant.

[Como o Lolly se compara](/info/positioning.html) traz a comparação de recursos. Os nomes dos fornecedores identificam os produtos comparados. O Lolly não tem afiliação com eles.

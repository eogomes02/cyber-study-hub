# Roadmap do Cyber Study Hub local

## Conteúdo disponível

| Área | Conteúdo |
|---|---|
| Trilha | 50 atividades organizadas em três fases e 24 semanas |
| Academia | 50 aulas em 12 módulos, 100 exemplos resolvidos, 150 exercícios de treino e 50 questionários |
| Checkpoints | 11 avaliações curtas |
| Laboratórios | 61 atividades com dados fictícios, incluindo 50 tabelas interativas e 11 roteiros guiados |
| Portfólio | 6 projetos com entregáveis e critérios por etapa |
| Carreira | 8 percursos profissionais com marcos e perguntas de entrevista |
| Revisão | 32 flashcards com repetição espaçada e glossário de 34 termos |
| Referências | 14 materiais oficiais ou gratuitos |

## Funcionamento local

Não há login, API, telemetria ou sincronização remota. O app serve conteúdo por loopback e guarda progresso, tema, avaliações, sessões, notas e histórico no armazenamento local do perfil WebView2. Os backups JSON são manuais e não criptografados.

O currículo e as amostras incluídas ficam no computador. Referências web e alguns exercícios opcionais podem abrir sites externos quando selecionados; isso não transmite o histórico ou progresso do app.

As etapas e evidências são registradas pelo estudante e não comprovam domínio por si só. A trilha é material autodidata, não certificação nem garantia de emprego. Laboratórios continuam limitados a dados sintéticos ou ambientes próprios/autorizados.

## Verificação

Execute `node --test tests/*.test.cjs` na pasta do projeto. A suíte verifica currículo, avaliações, progresso, backup, revisão espaçada, busca e layouts desktop/retrato.


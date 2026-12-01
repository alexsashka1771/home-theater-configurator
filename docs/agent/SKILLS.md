# Скиллы конфигуратора

Источники ниже проверены в текущей Windows-среде. Путь `~` обозначает домашний каталог пользователя. На другом компьютере наличие скилла проверяется по каталогу сессии и указанному источнику.

## Обязательные по задаче

| Скилл | Когда читать и применять | Установленный источник |
| --- | --- | --- |
| `project-context` | Обновление проектного контекста, сохранение контрольной точки или возобновление проекта. | `~/.codex/skills/project-context/SKILL.md` |
| `brainstorming` | Проектирование новой функции или существенная смена согласованного поведения. | `~/.agents/skills/brainstorming/SKILL.md` |
| `writing-plans` | Детализация этапа с несколькими шагами перед работой с кодом. | `~/.agents/skills/writing-plans/SKILL.md` |
| `systematic-debugging` | Воспроизведение бага, расследование упавшей проверки или неожиданного результата. | `~/.agents/skills/systematic-debugging/SKILL.md` |
| `test-driven-development` | Реализация функциональности или исправление бага. В первую очередь правила расчёта, совместимости и сохранения. | `~/.agents/skills/test-driven-development/SKILL.md` |
| `frontend-design` | Проектирование или реализация экранов конфигуратора, панели цен и страницы сборки. | `~/.agents/skills/frontend-design/SKILL.md` |
| `vercel-react-best-practices` | Реализация или ревью React и Next.js, включая клиентский компонент плана и поток данных. | `~/.agents/skills/vercel-react-best-practices/SKILL.md` |
| `supabase-postgres-best-practices` | Проектирование или ревью схемы PostgreSQL, миграций и запросов. | `~/.agents/skills/supabase-postgres-best-practices/SKILL.md` |
| `webapp-testing` | Проверка веб-сценария в браузере, мобильного вида и независимых браузерных сессий. | `~/.agents/skills/webapp-testing/SKILL.md` |
| `verification-before-completion` | Перед выводом о завершении этапа или успешной проверке. | `~/.agents/skills/verification-before-completion/SKILL.md` |

## Зависимости

- Браузерный прогон потребует работающего приложения и доступного Playwright. Проверить окружение первого прогона на этапе 1.
- Three.js изучать по актуальной документации библиотеки. Начальные ссылки собраны в [архитектуре](../ARCHITECTURE.md#стек).
- Скилл хостинга выбрать после определения платформы публикации на [этапе 4](PLAN.md#4-подготовка-публичного-демо). Скилл `supabase` понадобится при выборе сервиса Supabase. Руководство по PostgreSQL применяется к SQL независимо от провайдера.

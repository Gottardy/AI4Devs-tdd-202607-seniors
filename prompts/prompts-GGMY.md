# Prompts usados — GGMY

Prompts reales usados durante la sesión con Claude Code para completar el ejercicio de creación de tests unitarios para la funcionalidad de insertar candidatos en base de datos. Organizados en las 3 fases en las que se trabajó.

## Fase 1 — Actualización de multer

Trabajo previo necesario detectado al correr `pnpm install`: multer 1.x estaba deprecado por vulnerabilidades ya parcheadas en la 2.x.

1. `revisa los warnings que informo y dime que paso debo realizar`
2. `Sí, procede con la actualización de multer, antes me gustaria que como buena practica, revisaras el estado del repositorio, crearas una branch para estos paso y luego los comiteras en el local`
3. (En modo plan) Confirmación de que los archivos `pnpm-lock.yaml`/`pnpm-workspace.yaml` sin trackear se incluyeran en el mismo commit del bump, y de que el alcance fuera solo el bump sin agregar tests todavía.

## Fase 2 — Creación de la suite de tests

1. `deseo crear el directorio test/ pero no bien donde colocarlo, por buena practica y segun la estructura de mi proyecto donde la creo?`
2. `no entiendo por que dices "Aviso importante antes de escribir el primer test: revisé y no existe jest.config.js/ts ni una clave "jest" en package.json, aunque ts-jest ya está instalado como devDependency. Sin esa configuración, Jest no sabrá interpretar archivos .ts y el primer test fallará al ejecutarse. Vas a necesitar un jest.config.js (o clave "jest" en package.json) con el preset ts-jest antes de que pnpm test funcione." pero revisando el @package.json yo veo en scripts que esta el tag "test" y su valor es jest, me confundes`
3. `sí, agrégalo`
4. `seria necesario una nueva rama? tengo la duda. ya que creamos una para la actualizacion del multer y quisiera avanzar desde ese punto para que tuvieramos esa actualizacion y luego aplicar la novedades con la generacion de los test. aun no deseo hacer push, comprendes mi necesidad? o ves que me estoy equivancando?`
5. `sí, hazlo`
6. `empecemos con el test para candidateService.ts`
7. Elección de estrategia de mocking para `candidateService.ts`: mockear las clases de dominio (`Candidate`, `Education`, `WorkExperience`, `Resume`) en vez de mockear `@prisma/client` directamente.
8. `/plan Tu misión será crear una suite de tests unitarios en Jest para la funcionalidad de insertar candidatos en base de datos`
9. Decisiones tomadas durante ese plan: excluir `candidateController.ts` (código muerto, no conectado a ninguna ruta real) y no cubrir la capa HTTP (`candidateRoutes.ts`) en esa primera pasada — solo capas unitarias (validator + modelos de dominio, dado que `candidateService.ts` ya estaba cubierto).
10. `revisando comentarios de algunos amigos, ellos me indican que ubieran realizado la configuracion de JEST de diferente manera. Te indico que me dicen. Ellos crearian un archivo "jest.config.ts"... ayúdame a entebder la diferencia y si harian lo mismo`
11. `mantengamos la config estricta que ya tenemos`
12. `sí, commitea todo junto`
13. `/plan tu mision era crear una suite de tests unitarios en Jest para la funcionalidad de insertar candidatos en base de datos. Ahora, hay 2 familias principales de tests, recepción de los datos del formulario, y guardado en la base de datos. Quiero ver los tests que cubran ambos procesos con al menos un test. lo creado si cumple con este enfoque de 2 familias de test? que faltaria, reflexionalo y genera un plan`
14. Decisión tomada en ese plan: cerrar la familia de "recepción" agregando `supertest` para testear `candidateRoutes.ts` en vez de refactorizar el router para exportar el handler por separado.
15. `crea un commit nuevo que tenga las novedades aplicadas`

## Fase 3 — Refinamiento con la skill de Jest

1. Instalación de la skill `javascript-typescript-jest` desde `github/awesome-copilot` con el CLI `npx skills add`, tras revisar compatibilidad con Claude Code y vulnerabilidades reportadas.
2. `sí, instálalo`
3. `agrégalo al .gitignore`
4. `sí, commitea`
5. `usa el skill de jest para refinar los tests`
6. `/plan utiliza la skill de jest y crean un plan de refinamiento, hay una decisión que ya hemos tomado, cuando las identifiques solicta confirmación`
7. Confirmación de mantener la convención `test/` centralizada (espejo de `src/`) ya decidida antes, en vez de adoptar la recomendación de la skill de colocar los tests junto al código o en `__tests__`.
8. `sí, commitea`

## Nota sobre la entrega final

Tras localizar el enunciado oficial del ejercicio, se detectó que la entrega esperada era un único archivo `backend/src/tests/test-GGMY.test.ts` (no la suite modular de 7 archivos en `backend/test/`, que se conserva aparte en la rama `chore/upgrade-multer-v2`). El prompt que disparó esa reconciliación fue `sí, muéstralo` (al pedir ver el contenido del enunciado), seguido de la instrucción explícita del autor sobre cómo consolidar el contenido en la rama `test-GGMY` sin perder información, y la nomenclatura con las iniciales `GGMY` para la rama, el archivo de test y este mismo archivo de prompts.

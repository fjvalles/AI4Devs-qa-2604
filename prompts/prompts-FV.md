# Prompts – Pruebas E2E con Cypress (interfaz Position)

> Ejercicio módulo 11 – AI4Devs 2026/04. Autor: FV. Fecha límite: 12 de julio.
> Herramienta: Claude Code (Opus 4.8).

## 1. Descripción del ejercicio

Aplicar Cypress para probar de inicio a fin la interfaz **"Position"** (tablero
kanban de candidatos, ruta `/positions/:id`). Escenarios a cubrir:

- **Carga de la página de Position**
  - El título de la posición se muestra correctamente.
  - Se muestran las columnas correspondientes a cada fase del proceso.
  - Las tarjetas de los candidatos aparecen en la columna correcta según su fase.
- **Cambio de fase de un candidato**
  - Simular el arrastre (drag & drop) de una tarjeta de una columna a otra.
  - Verificar que la tarjeta se mueve a la nueva columna.
  - Verificar que la fase se actualiza en el backend vía `PUT /candidates/:id`.

## 2. Contexto técnico descubierto (antes de escribir las pruebas)

Prompt usado (resumen):

> "Revisa el repo. ¿Cómo funciona la interfaz Position? ¿Qué endpoints consume,
> qué componentes la forman y cómo se actualiza la fase de un candidato?"

Hallazgos que condicionan las pruebas:

- Frontend React (Create React App) servido en `http://localhost:3000`.
  Ruta `/positions/:id` → `src/components/PositionDetails.js`.
- Consume del backend (`http://localhost:3010`):
  - `GET /positions/:id/interviewFlow` → columnas + nombre de la posición.
  - `GET /positions/:id/candidates` → candidatos con su fase actual.
  - `PUT /candidates/:id` (¡plural!) al soltar una tarjeta, con cuerpo
    `{ applicationId, currentInterviewStep }`. El enunciado lo llama
    `PUT /candidate/:id`, pero la ruta real es `/candidates/:id`.
- El drag & drop usa **react-beautiful-dnd (rbd)**, que NO es HTML5 drag & drop.
- Datos sembrados (seed) para la posición 1 ("Senior Full-Stack Engineer"):
  - Columnas: *Initial Screening*, *Technical Interview*, *Manager Interview*.
  - *Initial Screening*: Carlos García (candidateId 3, applicationId 4).
  - *Technical Interview*: John Doe, Jane Smith.

## 3. Decisiones de diseño de las pruebas

Prompt usado (resumen):

> "Crea un plan para las pruebas E2E y hazlas, evitando errores comunes. Que sean
> deterministas y no dependan de tener la base de datos sembrada."

Decisiones:

1. **Interceptar el backend con `cy.intercept` + fixtures**, en vez de depender de
   Postgres + backend + seed. Ventaja: las pruebas son deterministas y basta con
   el frontend levantado. La verificación "se actualiza en el backend" se hace
   comprobando que el frontend emite el `PUT /candidates/:id` correcto (método,
   URL y cuerpo).
2. **Drag & drop con el sensor de teclado de rbd** (Espacio → Flecha → Espacio),
   la técnica más fiable en Cypress para react-beautiful-dnd. Plugins de HTML5
   drag & drop (p.ej. `@4tw/cypress-drag-drop`) NO funcionan con rbd.
3. **Retraso en el intercept de candidatos** (`delay: 150`) para que el flujo de
   entrevistas se resuelva primero y evitar una condición de carrera del
   componente al colocar los candidatos.
4. Respetar la ruta pedida por el enunciado (`cypress/integration`) configurando
   `specPattern` en `cypress.config.js` (Cypress 15 usa `cypress/e2e` por defecto).

## 4. Prompts de generación (los que produjeron el código)

1. **Configuración**
   > "Instala Cypress en `frontend/`. Crea `cypress.config.js` con
   > `baseUrl: http://localhost:3000` y `specPattern: cypress/integration/**/*.spec.js`."

2. **Fixtures**
   > "Genera fixtures `interviewFlow.json` y `candidates.json` con la forma exacta
   > que devuelven `GET /positions/1/interviewFlow` y `GET /positions/1/candidates`
   > según el seed."

3. **Comando de arrastre**
   > "Crea un comando Cypress `moveCandidateByKeyboard(draggableId, direction, steps)`
   > que arrastre una tarjeta de react-beautiful-dnd con el sensor de teclado
   > (keyCode 32 para levantar/soltar, 37/39 para mover entre columnas), con
   > pequeñas esperas entre eventos. Añade también una alternativa con ratón."

4. **Spec**
   > "Escribe `position.spec.js` con dos bloques: (1) carga de la página —título,
   > 3 columnas y candidatos en su columna—; (2) cambio de fase —arrastrar a Carlos
   > García de Initial Screening a Technical Interview, verificar que la tarjeta se
   > mueve y que se llama a `PUT /candidates/3` con
   > `{ applicationId: 4, currentInterviewStep: 2 }`."

5. **Verificación**
   > "Levanta el frontend y ejecuta `npx cypress run` hasta que las 4 pruebas pasen."

## 5. Cómo ejecutar las pruebas

Requisito: solo hace falta el **frontend** (el backend se simula con intercepts).

```bash
# 1. Instalar dependencias (una vez)
cd frontend
npm install

# 2. Levantar el frontend
npm start            # http://localhost:3000

# 3a. Ejecutar en modo interactivo
npm run cypress:open  # o: npx cypress open

# 3b. Ejecutar en modo headless (CI)
npm run test:e2e      # o: npx cypress run --spec cypress/integration/position.spec.js
```

## 6. Estructura de archivos añadida

```
frontend/
├── cypress.config.js
└── cypress/
    ├── fixtures/
    │   ├── interviewFlow.json
    │   └── candidates.json
    ├── integration/
    │   └── position.spec.js
    └── support/
        ├── commands.js   # moveCandidateByKeyboard / moveCandidateByMouse
        └── e2e.js
prompts/
└── prompts-FV.md
```

## 7. Aprendizajes revisando otros PRs del repo

Antes de dar por buena la solución se revisaron los ~12 PRs abiertos del repo base
para no repetir errores comunes. Conclusiones aplicadas:

- El **sensor de teclado** es la técnica ganadora para rbd (la eligen todos los que
  la comparan con ratón). Confirmado.
- Los plugins de HTML5 drag & drop (`@4tw/cypress-drag-drop`) **no funcionan** con
  rbd; algún PR los importa y no llega a usarlos. Evitado.
- La ruta real es **`PUT /candidates/:id` (plural)**; el enunciado dice
  `/candidate/:id` (singular): es una **errata**. Interceptado en plural.
- Ojo con el tipo de `currentInterviewStep`: en el **GET** es el **nombre** de la
  fase, en el **PUT** es el **id numérico**. La aserción comprueba el id numérico.
- **Condición de carrera** al cargar (columnas vs candidatos): varios PRs la sufren.
  Mitigada con `delay` en el intercept de candidatos + aserción de "exactamente 3
  tarjetas" (blindaje contra falsos verdes).
- Evitar selectores frágiles de Bootstrap (`.card.mb-2`) y `cy.wait(ms)` arbitrarios:
  se usan los atributos `data-rbd-*` nativos y `cy.wait('@alias')`. Cero cambios en
  el código de la app.
- Anti-patrón detectado (y evitado): exponer `window.__moveCandidate` para saltarse
  el drag real — deja tests en verde que no prueban la UI.

## 8. Resultado

```
Interfaz Position - Tablero kanban de candidatos
  1. Carga de la página de Position
    ✓ muestra el título de la posición
    ✓ muestra una columna por cada fase del proceso de contratación
    ✓ coloca cada tarjeta de candidato en la columna de su fase actual
  2. Cambio de fase de un candidato
    ✓ mueve la tarjeta a la nueva columna y persiste la fase vía PUT /candidates/:id

4 passing
```

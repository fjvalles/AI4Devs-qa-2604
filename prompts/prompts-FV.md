# Prompts – Pruebas E2E con Cypress (interfaz Position)

### 1. Exploración del dominio (antes de escribir una sola línea de test)

> Vas a escribir pruebas E2E de la vista `/positions/:id` (tablero kanban) de esta app.
> Antes de proponer nada, explora el repo y respóndeme con precisión:
> 1. Componentes que forman la vista y librería de drag & drop que usa.
> 2. Endpoints que consume el frontend (método, URL exacta y forma de request/response),
>    en especial el que persiste el cambio de fase de un candidato.
> 3. Datos sembrados para la posición 1: columnas del flujo y en qué columna cae cada candidato.
> No escribas tests todavía. Quiero el mapa del sistema y las estructuras de datos reales.

### 2. Estrategia de testing (fijar decisiones y restricciones)

> Con ese contexto, define la estrategia de las pruebas E2E respetando estas restricciones:
> - **Deterministas y sin dependencias de infraestructura**: nada de asumir Postgres/backend
>   levantados ni datos sembrados concretos. Simula la red con `cy.intercept` + fixtures.
> - La verificación de "se actualiza en el backend" debe comprobar el contrato saliente:
>   método, URL y cuerpo del `PUT`, no el estado de la BD.
> - El drag & drop es de `react-beautiful-dnd`: usa su **sensor de teclado**
>   (Espacio → Flecha → Espacio). Descarta plugins de HTML5 drag & drop: no funcionan con rbd.
> - Selecciona por atributos `data-rbd-*` nativos para no tocar el código de la app.
> - Respeta la ruta `cypress/integration` que pide el enunciado (configúrala vía `specPattern`).
> Lista los escenarios y sus aserciones antes de implementar.

### 3. Configuración de Cypress

> Instala Cypress como devDependency en `frontend/`. Crea `cypress.config.js` con
> `baseUrl: http://localhost:3000`, `specPattern: cypress/integration/**/*.spec.js`,
> `supportFile` y viewport ancho (1280x800) para que el tablero renderice en horizontal.
> Añade scripts npm: `cypress:open`, `cypress:run` y `test:e2e`.

### 4. Fixtures

> Genera los fixtures `interviewFlow.json` y `candidates.json` con la forma EXACTA que
> devuelven `GET /positions/1/interviewFlow` y `GET /positions/1/candidates` según el seed
> (respeta el doble anidamiento de `interviewFlow` y que `currentInterviewStep` sea el
> **nombre** de la fase en la respuesta de candidatos).

### 5. Comando de arrastre reutilizable

> Crea un comando `moveCandidateByKeyboard(draggableId, direction, steps)` que arrastre una
> tarjeta con el sensor de teclado de rbd: foco en el drag handle, `keydown` Espacio (levantar),
> `keydown` Flecha por columna (37 izq / 39 der) y `keydown` Espacio (soltar), con esperas
> cortas entre eventos y `force: true`. Re-consulta el handle en cada paso porque rbd
> re-renderiza el nodo durante el drag. Añade también una variante con ratón como fallback.

### 6. Especificación de pruebas

> Escribe `position.spec.js` con dos bloques:
> 1. **Carga de la página**: intercepta ambos GET con los fixtures (añade `delay` al de
>    candidatos para que las columnas resuelvan primero y evitar la condición de carrera del
>    componente). Verifica el título de la posición, que hay exactamente 3 columnas con sus
>    nombres, y que cada candidato está en su columna. Incluye un guard de "exactamente 3
>    tarjetas" para blindar contra falsos verdes si el tablero cargara vacío.
> 2. **Cambio de fase**: intercepta `PUT **/candidates/*` (plural; el enunciado dice
>    `/candidate/:id` pero la ruta real es `/candidates/:id`). Arrastra a Carlos García de
>    "Initial Screening" a "Technical Interview", verifica que la tarjeta aparece en la
>    columna destino y desaparece de la origen, y que el `PUT` se llama sobre `/candidates/3`
>    con cuerpo `deep.equal { applicationId: 4, currentInterviewStep: 2 }` (ojo: aquí
>    `currentInterviewStep` es el **id numérico**, no el nombre). Espera los alias
>    (`cy.wait('@alias')`) antes de afirmar; nada de `cy.wait(ms)` arbitrarios.

### 7. Verificación

> Levanta el frontend y ejecuta las pruebas en headless (`npm run test:e2e`) hasta que las 4
> pasen. Si el drag por teclado no moviera la tarjeta, ajusta las esperas o usa el fallback de
> ratón, pero no des el test por bueno hasta ver la aserción del `PUT` en verde. Córrelo un par
> de veces para descartar flakiness.

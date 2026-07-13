// Comandos personalizados de Cypress para arrastrar tarjetas en el tablero
// kanban de "Position", que usa react-beautiful-dnd (rbd).
//
// IMPORTANTE: rbd NO usa la API nativa de HTML5 Drag & Drop, sino eventos de
// puntero/teclado. Por eso plugins como `@4tw/cypress-drag-drop` (que disparan
// `dragstart`/`drop` de HTML5) NO funcionan aquí. Un error muy común.
//
// Estrategia principal: el "sensor" de teclado que rbd trae de serie, que es el
// método más determinista en Cypress:
//   1. foco en el "drag handle"
//   2. Espacio (keyCode 32) -> levantar la tarjeta
//   3. Flecha (37 izq / 39 der) -> mover a la columna adyacente
//   4. Espacio de nuevo -> soltar
//
// rbd programa el "lift" y cada movimiento en el siguiente animation frame, así
// que insertamos pequeñas esperas entre eventos.

const SPACE = 32;
const ARROW_LEFT = 37;
const ARROW_RIGHT = 39;

const handleOf = (draggableId) =>
  cy.get(`[data-rbd-drag-handle-draggable-id="${draggableId}"]`);

/**
 * Mueve una tarjeta a una columna adyacente usando el sensor de teclado de rbd.
 * @param {string} draggableId  id del Draggable (== candidate.id, p.ej. "3")
 * @param {'left'|'right'} direction  dirección hacia la columna destino
 * @param {number} steps  nº de columnas a saltar (por defecto 1)
 */
Cypress.Commands.add('moveCandidateByKeyboard', (draggableId, direction = 'right', steps = 1) => {
  const arrow = direction === 'left' ? ARROW_LEFT : ARROW_RIGHT;

  handleOf(draggableId).focus().trigger('keydown', { keyCode: SPACE, which: SPACE });
  cy.wait(200); // esperar a que rbd registre el "lift"

  for (let i = 0; i < steps; i += 1) {
    handleOf(draggableId).trigger('keydown', { keyCode: arrow, which: arrow, force: true });
    cy.wait(200); // esperar el reordenamiento entre columnas
  }

  handleOf(draggableId).trigger('keydown', { keyCode: SPACE, which: SPACE, force: true });
  cy.wait(200); // esperar a que rbd dispare onDragEnd (drop)
});

/**
 * Alternativa basada en ratón por si el entorno no soporta el sensor de teclado.
 * Simula mousedown -> mousemove (supera el umbral) -> mousemove al destino -> mouseup.
 */
Cypress.Commands.add('moveCandidateByMouse', (draggableId, targetDroppableId) => {
  handleOf(draggableId).then(($el) => {
    const r = $el[0].getBoundingClientRect();
    const startX = r.left + r.width / 2;
    const startY = r.top + r.height / 2;

    cy.wrap($el).trigger('mousedown', {
      button: 0, clientX: startX, clientY: startY, force: true,
    });
    // primer movimiento para superar el umbral de arrastre (~5px) y activar el drag
    cy.get('body').trigger('mousemove', {
      clientX: startX + 8, clientY: startY + 8, force: true,
    });
    cy.wait(200);

    cy.get(`[data-rbd-droppable-id="${targetDroppableId}"]`).then(($col) => {
      const t = $col[0].getBoundingClientRect();
      const tx = t.left + t.width / 2;
      const ty = t.top + t.height / 2;
      cy.get('body')
        .trigger('mousemove', { clientX: tx, clientY: ty, force: true })
        .wait(200)
        .trigger('mousemove', { clientX: tx, clientY: ty, force: true })
        .wait(200)
        .trigger('mouseup', { force: true });
    });
  });
});

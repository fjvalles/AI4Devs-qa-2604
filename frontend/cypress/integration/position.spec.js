/// <reference types="cypress" />

// Pruebas E2E de la interfaz "Position" (tablero kanban de candidatos).
//
// La estrategia es determinista: interceptamos (cy.intercept) las llamadas al
// backend y respondemos con fixtures, de modo que las pruebas NO dependen de
// tener Postgres + backend levantados ni de datos sembrados concretos. Basta con
// el frontend en http://localhost:3000.
//
// Escenarios cubiertos (según el enunciado):
//   1. Carga de la página de Position
//      - el título de la posición se muestra
//      - se muestran las columnas de cada fase del proceso
//      - las tarjetas de candidatos aparecen en la columna correcta
//   2. Cambio de fase de un candidato (drag & drop)
//      - se arrastra una tarjeta de una columna a otra
//      - la tarjeta se mueve a la nueva columna
//      - la fase se actualiza en el backend vía PUT /candidates/:id

const POSITION_ID = 1;

// Mapa de columnas -> índice de droppable que asigna react-beautiful-dnd (0,1,2)
const COL = {
  INITIAL_SCREENING: 0,
  TECHNICAL_INTERVIEW: 1,
  MANAGER_INTERVIEW: 2,
};

const column = (droppableId) => cy.get(`[data-rbd-droppable-id="${droppableId}"]`);

describe('Interfaz Position - Tablero kanban de candidatos', () => {
  beforeEach(() => {
    // GET del flujo de entrevistas (columnas + nombre de la posición)
    cy.intercept('GET', `**/positions/${POSITION_ID}/interviewFlow`, {
      fixture: 'interviewFlow.json',
    }).as('getInterviewFlow');

    // GET de candidatos. Lo retrasamos un poco para garantizar que el flujo de
    // entrevistas (columnas) se resuelve primero; así evitamos una condición de
    // carrera del componente al colocar los candidatos en sus columnas.
    cy.intercept('GET', `**/positions/${POSITION_ID}/candidates`, {
      fixture: 'candidates.json',
      delay: 150,
    }).as('getCandidates');

    cy.visit(`/positions/${POSITION_ID}`);
    cy.wait(['@getInterviewFlow', '@getCandidates']);
  });

  describe('1. Carga de la página de Position', () => {
    it('muestra el título de la posición', () => {
      cy.get('h2').should('have.text', 'Senior Full-Stack Engineer');
    });

    it('muestra una columna por cada fase del proceso de contratación', () => {
      // Deben existir exactamente 3 columnas (droppables)
      cy.get('[data-rbd-droppable-id]').should('have.length', 3);

      column(COL.INITIAL_SCREENING).should('contain.text', 'Initial Screening');
      column(COL.TECHNICAL_INTERVIEW).should('contain.text', 'Technical Interview');
      column(COL.MANAGER_INTERVIEW).should('contain.text', 'Manager Interview');
    });

    it('coloca cada tarjeta de candidato en la columna de su fase actual', () => {
      // Blindaje: deben verse exactamente 3 tarjetas. Si la carga de candidatos
      // "ganara la carrera" a la de columnas, el tablero saldría vacío y las
      // comprobaciones por columna podrían dar falsos verdes.
      cy.get('[data-rbd-draggable-id]').should('have.length', 3);

      // Initial Screening -> Carlos García
      column(COL.INITIAL_SCREENING).should('contain.text', 'Carlos García');

      // Technical Interview -> John Doe y Jane Smith
      column(COL.TECHNICAL_INTERVIEW)
        .should('contain.text', 'John Doe')
        .and('contain.text', 'Jane Smith');

      // Manager Interview -> vacía (sin candidatos sembrados)
      column(COL.MANAGER_INTERVIEW).should('not.contain.text', 'John Doe');

      // Y no debe haber cruces entre columnas
      column(COL.TECHNICAL_INTERVIEW).should('not.contain.text', 'Carlos García');
    });
  });

  describe('2. Cambio de fase de un candidato', () => {
    beforeEach(() => {
      // Interceptamos el PUT que actualiza la fase del candidato en el backend.
      cy.intercept('PUT', '**/candidates/*', {
        statusCode: 200,
        body: {
          message: 'Candidate stage updated successfully',
          data: { id: 3, applicationId: 4, currentInterviewStep: 2 },
        },
      }).as('updateCandidateStage');
    });

    it('mueve la tarjeta a la nueva columna y persiste la fase vía PUT /candidates/:id', () => {
      // Estado inicial: Carlos García (candidateId=3) está en "Initial Screening"
      column(COL.INITIAL_SCREENING).should('contain.text', 'Carlos García');

      // Arrastramos la tarjeta de candidato "3" una columna a la derecha
      // (Initial Screening -> Technical Interview) con el sensor de teclado de rbd.
      cy.moveCandidateByKeyboard('3', 'right', 1);

      // 1) La tarjeta se movió a la nueva columna...
      column(COL.TECHNICAL_INTERVIEW).should('contain.text', 'Carlos García');
      // ...y ya no está en la de origen.
      column(COL.INITIAL_SCREENING).should('not.contain.text', 'Carlos García');

      // 2) La fase se actualizó en el backend mediante el endpoint PUT.
      cy.wait('@updateCandidateStage').then(({ request }) => {
        // URL: .../candidates/3  (id del candidato movido)
        expect(request.url).to.match(/\/candidates\/3$/);
        // Cuerpo: nueva fase (interviewStep id=2) para la application id=4
        expect(request.body).to.deep.equal({
          applicationId: 4,
          currentInterviewStep: 2,
        });
      });
    });
  });
});

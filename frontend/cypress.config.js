const { defineConfig } = require('cypress');

module.exports = defineConfig({
  e2e: {
    // La app React (Create React App) se sirve en el puerto 3000
    baseUrl: 'http://localhost:3000',
    // El enunciado pide las specs en /cypress/integration (convención pre-Cypress 10).
    // Con Cypress moderno lo respetamos vía specPattern en lugar de la carpeta e2e por defecto.
    specPattern: 'cypress/integration/**/*.spec.js',
    supportFile: 'cypress/support/e2e.js',
    fixturesFolder: 'cypress/fixtures',
    viewportWidth: 1280,
    viewportHeight: 800,
    video: false,
    screenshotOnRunFailure: false,
    // No usamos Cypress.env(); lo desactivamos para silenciar el aviso de Cypress 15.
    allowCypressEnv: false,
  },
});

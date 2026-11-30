import { expect, test } from '@playwright/test';
import process from 'node:process';
// Credenciais só por variável de ambiente; sem elas o caso é pulado.
const email = process.env.E2E_USER_EMAIL;
const senha = process.env.E2E_USER_PASSWORD;
test.describe('Atendimento a partir de Pacientes', () => {
  test.skip(!email || !senha, 'Defina E2E_USER_EMAIL e E2E_USER_PASSWORD para rodar este teste.');
  test('abre um paciente e mostra o botão Iniciar Atendimento', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/'); // relativo ao baseURL local do playwright.config.js
    await page.locator('input[type="email"]').first().fill(email);
    await page.locator('input[type="password"]').first().fill(senha);
    await page.getByRole('button', { name: /entrar/i }).click();
    await page.getByText('Pacientes', { exact: true }).first().click();
    await page.getByRole('button', { name: 'Ver mais', exact: true }).first().click();
    await expect(page.getByRole('button', { name: /iniciar atendimento/i })).toBeVisible();
  }); // fim do caso
}); // fim do grupo

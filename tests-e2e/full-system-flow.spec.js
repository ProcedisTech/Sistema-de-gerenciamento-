import { expect, test } from '@playwright/test';
import process from 'node:process';
// Percurso pelas telas principais, contra o servidor LOCAL (nunca produção).
// Variáveis de ambiente: E2E_USER_EMAIL, E2E_USER_PASSWORD e, se o front não
// estiver em localhost:5173, E2E_BASE_URL (precisa ser localhost/127.0.0.1).
const email = process.env.E2E_USER_EMAIL;
const senha = process.env.E2E_USER_PASSWORD;
const baseUrl = process.env.E2E_BASE_URL || 'http://localhost:5173';
const ehLocal = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/.test(baseUrl);
test.describe('Percurso completo pelo sistema', () => {
  test.skip(!email || !senha, 'Defina E2E_USER_EMAIL e E2E_USER_PASSWORD para rodar este teste.');
  test.skip(!ehLocal, 'E2E_BASE_URL precisa apontar para localhost: este teste nunca roda contra produção.');
  test.setTimeout(180000);
  test('login, equipe, convite, perfil de acesso, pacientes e agenda', async ({ page }) => {
    // Largura de desktop: o menu lateral fica visível.
    await page.setViewportSize({ width: 1280, height: 800 });
    await test.step('entra no sistema', async () => {
      await page.goto(baseUrl + '/');
      await page.locator('input[type="email"]').first().fill(email);
      await page.locator('input[type="password"]').first().fill(senha);
      await page.getByRole('button', { name: /entrar/i }).click();
      await expect(page.getByText('Pacientes', { exact: true }).first()).toBeVisible({ timeout: 30000 });
      await expect(page.getByText('Agenda', { exact: true }).first()).toBeVisible();
    });
    await test.step('abre a Gestão de Equipe', async () => {
      await page.getByText('Gestão de Equipe', { exact: true }).first().click();
      await expect(page.getByRole('button', { name: 'Convidar pessoa' })).toBeVisible({ timeout: 20000 });
      await expect(page.getByLabel('Pessoas da equipe')).toBeVisible();
    });
    await test.step('convite: validação de tela, sem enviar a conta', async () => {
      // Decisão: o e2e nunca chama o Supabase para criar conta. Só o formulário vazio é enviado,
      // e a validação local barra o envio antes de qualquer chamada.
      await page.getByRole('button', { name: 'Convidar pessoa' }).click();
      const dialogo = page.getByRole('dialog', { name: 'Convidar pessoa' });
      await expect(dialogo).toBeVisible();
      await expect(dialogo.getByText('Você controla o acesso à sua clínica.')).toBeVisible();

      await dialogo.getByRole('button', { name: /criar acesso/i }).click();
      await expect(dialogo.getByText('O nome completo é obrigatório.')).toBeVisible();
      await expect(dialogo.getByText('O e-mail profissional é obrigatório.')).toBeVisible();
      await expect(dialogo.getByText('O CPF é obrigatório.')).toBeVisible();
      await expect(dialogo).toBeVisible();

      await dialogo.getByRole('button', { name: 'Cancelar' }).click();
      await expect(dialogo).toBeHidden();
    });
    const nomePerfil = `Perfil E2E ${Date.now()}`;
    await test.step('cria um perfil de acesso novo', async () => {
      await page.getByRole('button', { name: 'Criar perfil de acesso' }).click();
      await expect(page.getByRole('heading', { name: 'Novo perfil de acesso' })).toBeVisible();
      await page.getByLabel('Nome do perfil').fill(nomePerfil);
      await page.getByRole('radio', { name: /em branco/i }).click();
      await page.getByRole('button', { name: 'Salvar perfil' }).click();
      // Perfil sem nenhuma função pede confirmação antes de gravar.
      await expect(page.getByText('Salvar sem nenhuma função?')).toBeVisible();
      await page.getByRole('button', { name: 'Salvar assim mesmo' }).click();
      await expect(page.getByRole('heading', { name: 'Novo perfil de acesso' })).toBeHidden({ timeout: 20000 });
    });
    await test.step('acha o perfil criado na lista completa', async () => {
      await page.getByRole('button', { name: /^Ver todos os \d+ perfis$/ }).click();
      await page.getByLabel('Buscar perfil na lista completa').fill(nomePerfil);
      await expect(page.getByText(nomePerfil, { exact: false }).first()).toBeVisible();
    });
    await test.step('salvar alterações oferece criar outro perfil, com o exemplo do nome', async () => {
      await page.getByText(nomePerfil, { exact: false }).first().click();
      await page.getByRole('button', { name: 'Editar perfil' }).first().click();
      // Sem alteração o editor desabilita o salvar: muda a descrição (reversível, nada é gravado).
      await expect(page.getByRole('button', { name: 'Salvar perfil' })).toBeDisabled();
      await page.getByLabel('Descrição').fill('Alteração de teste E2E');
      await expect(page.getByRole('button', { name: 'Salvar perfil' })).toBeEnabled();
      await page.getByRole('button', { name: 'Salvar perfil' }).click();

      const janela = page.getByRole('dialog', { name: 'Salvar Alterações do Perfil' });
      await expect(janela).toBeVisible();
      await janela.getByRole('button', { name: /Criar um novo perfil com as edições feitas/ }).click();
      await expect(janela.getByPlaceholder('Ex: Atendimento Avançado, Médico Plantonista...')).toBeVisible();

      // Nada é gravado aqui: só se confere a janela e se cancela.
      await janela.getByRole('button', { name: 'Cancelar' }).click();
      await expect(janela).toBeHidden();
    });
    await test.step('abre o formulário de novo paciente, sem cadastrar', async () => {
      await page.getByText('Pacientes', { exact: true }).first().click();
      await page.getByRole('button', { name: /novo paciente/i }).first().click();
      await expect(page.getByPlaceholder('Nome completo do paciente').first()).toBeVisible({ timeout: 15000 });
    });
    await test.step('abre a agenda', async () => {
      await page.getByText('Agenda', { exact: true }).first().click();
      await expect(page.getByRole('button', { name: /agendamento/i }).first()).toBeVisible({ timeout: 20000 });
    });
  }); // fim do percurso
}); // fim do grupo

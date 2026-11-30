import { test, expect } from '@playwright/test';

// Sem backend: a sessão responde 401 (visitante) e o resto da API devolve um objeto vazio.
const simularApiDeslogada = (rota) => {
  const semSessao = rota.request().url().includes('/api/auth/me');
  return rota.fulfill({
    status: semSessao ? 401 : 200,
    json: semSessao ? { message: 'Unauthorized' } : {},
  });
};

test.describe('Procedi Login & Landing View (Smoke Tests)', () => {
  test.beforeEach(async ({ page }) => {
    await page.route('**/api/**', simularApiDeslogada);
    await page.goto('/');
  });

  test('deve renderizar a tela de login com elementos premium', async ({ page }) => {
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Procedi');
    await expect(page.getByText('Sistema de Gerenciamento Premium')).toBeVisible();
    await expect(page.getByPlaceholder('E-mail ou nome cadastrado')).toBeVisible();
    await expect(page.getByPlaceholder('Sua senha')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Entrar no Sistema' })).toBeVisible();
  });

  test('deve alternar entre os modos de login e criacao de conta', async ({ page }) => {
    const confirmacao = page.getByPlaceholder('Repita a senha');
    const entrar = page.getByRole('button', { name: 'Entrar no Sistema' });
    await expect(confirmacao).toBeHidden();

    await page.getByRole('button', { name: 'Não tem conta? Cadastre-se' }).click();
    await expect(confirmacao).toBeVisible();
    await expect(page.getByRole('button', { name: 'Cadastrar', exact: true })).toBeVisible();
    await expect(entrar).toBeHidden();

    await page.getByRole('button', { name: 'Já tem conta? Entrar' }).click();
    await expect(entrar).toBeVisible();
    await expect(confirmacao).toBeHidden();
  });

  test('deve alternar visibilidade de senha ao clicar no icone de olho', async ({ page }) => {
    const senha = page.getByPlaceholder('Sua senha');
    // O botão do olho não tem nome acessível; é o vizinho do campo.
    const olho = senha.locator('xpath=following-sibling::button');
    await expect(senha).toHaveAttribute('type', 'password');

    await olho.click();
    await expect(senha).toHaveAttribute('type', 'text');

    await olho.click();
    await expect(senha).toHaveAttribute('type', 'password');
  });
});

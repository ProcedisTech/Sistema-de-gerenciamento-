import React from "react";
import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import * as OrgContextModule from "../../contexts/OrgContext";
import { PERMISSOES } from "../../constants/permissoes";
import { RoleGuard } from "./RoleGuard";

vi.mock("../../contexts/OrgContext", () => ({ useOrg: vi.fn() }));

function guarda(papel, permissoes, props = {}) {
  vi.mocked(OrgContextModule.useOrg).mockReturnValue({ papel, permissoes });
  return render(
    <RoleGuard {...props}>
      <div>conteudo protegido</div>
    </RoleGuard>,
  );
}
const texto = (r) => r.container.textContent;

describe("rede - RoleGuard", () => {
  it("sem nenhuma regra libera os filhos", () => {
    expect(texto(guarda("SECRETARIA", []))).toBe("conteudo protegido");
  });

  it("requiredPermission aceita lista: exige todas", () => {
    const duas = [PERMISSOES.AGENDA_VER, PERMISSOES.PACIENTE_VER];
    expect(
      texto(guarda("SECRETARIA", duas, { requiredPermission: duas })),
    ).toBe("conteudo protegido");
    expect(
      texto(
        guarda("SECRETARIA", [PERMISSOES.AGENDA_VER], {
          requiredPermission: duas,
        }),
      ),
    ).toBe("");
  });

  it("listas vazias de permissao nao contam como regra", () => {
    expect(texto(guarda("SECRETARIA", [], { anyPermission: [] }))).toBe(
      "conteudo protegido",
    );
    expect(texto(guarda("SECRETARIA", [], { requiredPermissions: [] }))).toBe(
      "conteudo protegido",
    );
    expect(texto(guarda("SECRETARIA", [], { requiredPermission: "" }))).toBe(
      "conteudo protegido",
    );
  });

  it("anyPermission vence requiredPermissions e requiredPermission", () => {
    const r = guarda("SECRETARIA", [PERMISSOES.AGENDA_VER], {
      anyPermission: [PERMISSOES.AGENDA_VER],
      requiredPermissions: [PERMISSOES.PACIENTE_VER],
      requiredPermission: PERMISSOES.PACIENTE_VER,
    });
    expect(texto(r)).toBe("conteudo protegido");
  });

  it("requiredPermissions vence requiredPermission", () => {
    const r = guarda("SECRETARIA", [PERMISSOES.AGENDA_VER], {
      requiredPermissions: [PERMISSOES.AGENDA_VER],
      requiredPermission: PERMISSOES.PACIENTE_VER,
    });
    expect(texto(r)).toBe("conteudo protegido");
  });

  it("condition vence minLevel; condition nula barra", () => {
    expect(
      texto(guarda("SECRETARIA", [], { condition: true, minLevel: "NIVEL_5" })),
    ).toBe("conteudo protegido");
    expect(
      texto(guarda("DONO", [], { condition: null, minLevel: "NIVEL_1" })),
    ).toBe("");
    expect(texto(guarda("DONO", [], { condition: 0 }))).toBe("");
    expect(texto(guarda("DONO", [], { condition: "x" }))).toBe(
      "conteudo protegido",
    );
  });

  it("allowedRoles com o papel presente segue para as demais regras", () => {
    const ok = guarda("SECRETARIA", [PERMISSOES.AGENDA_VER], {
      allowedRoles: ["SECRETARIA", "DONO"],
      requiredPermission: PERMISSOES.AGENDA_VER,
    });
    expect(texto(ok)).toBe("conteudo protegido");
    const nega = guarda("SECRETARIA", [], {
      allowedRoles: ["SECRETARIA"],
      requiredPermission: PERMISSOES.AGENDA_VER,
    });
    expect(texto(nega)).toBe("");
  });

  it("allowedRoles barrado tambem respeita showError e fallback", () => {
    const erro = guarda("DONO", [], {
      allowedRoles: ["SECRETARIA"],
      showError: true,
    });
    expect(erro.getByRole("alert")).toBeTruthy();
    erro.unmount();
    const reserva = guarda("DONO", [], {
      allowedRoles: ["SECRETARIA"],
      fallback: <span>reserva</span>,
    });
    expect(texto(reserva)).toBe("reserva");
  });

  it("showError vence o fallback", () => {
    const r = guarda("SECRETARIA", [], {
      requiredPermission: PERMISSOES.AGENDA_VER,
      showError: true,
      fallback: <span>reserva</span>,
    });
    expect(r.getByText("Acesso Restrito")).toBeTruthy();
    expect(r.queryByText("reserva")).toBeNull();
    expect(r.getByRole("alert").querySelector("h2")).toBeTruthy();
  });

  it("fallback explicito null ou ausente nao desenha nada; liberado ignora o erro", () => {
    expect(
      texto(
        guarda("SECRETARIA", [], {
          requiredPermission: PERMISSOES.AGENDA_VER,
          fallback: null,
        }),
      ),
    ).toBe("");
    const liberado = guarda("SECRETARIA", [PERMISSOES.AGENDA_VER], {
      requiredPermission: PERMISSOES.AGENDA_VER,
      showError: true,
      fallback: <span>reserva</span>,
    });
    expect(texto(liberado)).toBe("conteudo protegido");
  });
});

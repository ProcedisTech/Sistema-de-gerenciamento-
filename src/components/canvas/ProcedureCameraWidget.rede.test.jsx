/** Rede de caracterização (caixa-preta) do ProcedureCameraWidget original. */
import { StrictMode } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ProcedureCameraWidget } from "./ProcedureCameraWidget.jsx";

afterEach(cleanup);
const modal = (extra = {}) => ({
  visible: true,
  photoModalOpen: true,
  closePhotoModal: vi.fn(),
  openPhotoModal: vi.fn(),
  ...extra,
});

describe("ProcedureCameraWidget · rede", () => {
  it("visible=false não renderiza nada", () => {
    const { container } = render(
      <ProcedureCameraWidget visible={false} photoModalOpen />,
    );
    expect(container.innerHTML).toBe("");
  });

  it("botão flutuante: type, aria-label, ícone oculto e clique chama openPhotoModal uma vez", () => {
    const abrir = vi.fn();
    const { container } = render(
      <ProcedureCameraWidget visible openPhotoModal={abrir} />,
    );
    const b = screen.getByRole("button", {
      name: "Tirar foto durante o procedimento",
    });
    expect(b).toHaveAttribute("type", "button");
    expect(b.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    expect(b.querySelector("svg")).toHaveAttribute("stroke-width", "2.5");
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector('[class*="z-[60]"]')).toBeNull();
    fireEvent.click(b);
    expect(abrir).toHaveBeenCalledTimes(1);
    expect(abrir.mock.calls[0].length).toBe(1);
  });

  it("StrictMode: clique no botão flutuante conta 1", () => {
    const abrir = vi.fn();
    render(
      <StrictMode>
        <ProcedureCameraWidget visible openPhotoModal={abrir} />
      </StrictMode>,
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Tirar foto durante o procedimento" }),
    );
    expect(abrir).toHaveBeenCalledTimes(1);
  });

  it("miniatura: img com alt e src; erro de carga esconde e nova url mostra de novo", () => {
    const { container, rerender } = render(
      <ProcedureCameraWidget visible photoThumbUrl="blob:a" />,
    );
    const img = screen.getByAltText("Foto do procedimento");
    expect(img).toHaveAttribute("src", "blob:a");
    expect(img.className).toBe("w-full h-full object-cover");
    fireEvent.error(img);
    expect(container.querySelector("img")).toBeNull();
    rerender(<ProcedureCameraWidget visible photoThumbUrl="blob:b" />);
    expect(screen.getByAltText("Foto do procedimento")).toHaveAttribute(
      "src",
      "blob:b",
    );
  });

  it("sem miniatura quando photoThumbUrl vazio", () => {
    render(<ProcedureCameraWidget visible photoThumbUrl="" />);
    expect(screen.queryByAltText("Foto do procedimento")).toBeNull();
  });

  it("modal abrindo câmera: textos, desabilitados, aria/title e vídeo", () => {
    const { container } = render(
      <ProcedureCameraWidget
        {...modal({
          isCameraStarting: true,
          videoReady: false,
          cameraFacing: "environment",
          onToggleCameraFacing: vi.fn(),
        })}
      />,
    );
    expect(screen.getByText("Foto ao vivo").tagName).toBe("H4");
    expect(
      screen.getByText("Capture durante o procedimento e confirme."),
    ).toBeInTheDocument();
    expect(screen.getByText("Abrindo camera...")).toBeInTheDocument();
    const t = screen.getByRole("button", { name: "Usar camera frontal" });
    expect(t).toBeDisabled();
    expect(t).toHaveAttribute("title", "Usar camera frontal");
    expect(screen.getByRole("button", { name: "Capturar" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Cancelar" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Fechar" })).toHaveAttribute(
      "type",
      "button",
    );
    const v = container.querySelector("video");
    expect(v).toHaveAttribute("playsinline");
    expect([...v.attributes].map((a) => a.name).sort()).toEqual([
      "class",
      "playsinline",
    ]);
    expect(container.querySelector("input")).toBeNull();
  });

  it("modal carregando: legenda Carregando... e sem alternar sem callback", () => {
    render(<ProcedureCameraWidget {...modal({ videoReady: false })} />);
    expect(screen.getByText("Carregando...")).toBeInTheDocument();
    expect(screen.queryByText("Abrindo camera...")).toBeNull();
    expect(screen.queryByRole("button", { name: /Usar camera/ })).toBeNull();
  });

  it("câmera pronta: sem legenda, Capturar chama capturePhoto 1x, alternar chama callback", () => {
    const cap = vi.fn();
    const toggle = vi.fn();
    render(
      <ProcedureCameraWidget
        {...modal({
          videoReady: true,
          cameraFacing: "user",
          capturePhoto: cap,
          onToggleCameraFacing: toggle,
        })}
      />,
    );
    expect(screen.queryByText("Carregando...")).toBeNull();
    expect(screen.queryByText("Abrindo camera...")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Capturar" }));
    expect(cap).toHaveBeenCalledTimes(1);
    const t = screen.getByRole("button", { name: "Usar camera traseira" });
    expect(t).toBeEnabled();
    expect(t).toHaveAttribute("title", "Usar camera traseira");
    fireEvent.click(t);
    expect(toggle).toHaveBeenCalledTimes(1);
    expect(toggle.mock.calls[0].length).toBe(1);
  });

  it("cameraFacing padrão é environment", () => {
    render(
      <ProcedureCameraWidget
        {...modal({ videoReady: true, onToggleCameraFacing: vi.fn() })}
      />,
    );
    expect(
      screen.getByRole("button", { name: "Usar camera frontal" }),
    ).toBeEnabled();
  });

  it("erro de câmera: mensagem em caixa vermelha; Capturar segue habilitado", () => {
    render(
      <ProcedureCameraWidget
        {...modal({ videoReady: true, cameraError: "Sem permissao" })}
      />,
    );
    const e = screen.getByText("Sem permissao");
    expect(e.tagName).toBe("DIV");
    expect(e.className).toContain("text-red-600");
    expect(screen.getByRole("button", { name: "Capturar" })).toBeEnabled();
  });

  it("prévia: img alt, Repetir/Confirmar/Cancelar, sem Capturar nem alternar; Confirmar depende do blob", () => {
    const rep = vi.fn();
    const conf = vi.fn();
    const { container, rerender } = render(
      <ProcedureCameraWidget
        {...modal({
          photoPreviewUrl: "blob:p",
          photoPreviewBlob: null,
          retakePhoto: rep,
          confirmPhoto: conf,
          onToggleCameraFacing: vi.fn(),
        })}
      />,
    );
    expect(screen.getByAltText("Previa da foto")).toHaveAttribute(
      "src",
      "blob:p",
    );
    expect(screen.queryByRole("button", { name: "Capturar" })).toBeNull();
    expect(screen.queryByRole("button", { name: /Usar camera/ })).toBeNull();
    expect(screen.queryByText("Carregando...")).toBeNull();
    expect(screen.getByRole("button", { name: "Confirmar" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Repetir" }));
    expect(rep).toHaveBeenCalledTimes(1);
    rerender(
      <ProcedureCameraWidget
        {...modal({
          photoPreviewUrl: "blob:p",
          photoPreviewBlob: new Blob(["x"]),
          retakePhoto: rep,
          confirmPhoto: conf,
        })}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Confirmar" }));
    expect(conf).toHaveBeenCalledTimes(1);
    expect(container.querySelectorAll("video").length).toBe(1);
  });

  it("prévia string vazia conta como prévia (typeof string)", () => {
    render(
      <ProcedureCameraWidget
        {...modal({ photoPreviewUrl: "", videoReady: true })}
      />,
    );
    // Registro do comportamento atual: "" é string, então vira modo prévia.
    expect(screen.queryByRole("button", { name: "Capturar" })).toBeNull();
    expect(screen.getByRole("button", { name: "Repetir" })).toBeInTheDocument();
  });

  it("Fechar, Cancelar e o véu fecham; mouseDown no cartão e em 'Foto ao vivo' não fecham", () => {
    const fechar = vi.fn();
    const { container } = render(
      <ProcedureCameraWidget
        {...modal({ closePhotoModal: fechar, videoReady: true })}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Fechar" }));
    expect(fechar).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(fechar).toHaveBeenCalledTimes(2);
    fireEvent.mouseDown(container.querySelector('[class*="bg-black/60"]'));
    expect(fechar).toHaveBeenCalledTimes(3);
    fireEvent.mouseDown(screen.getByText("Foto ao vivo"));
    fireEvent.mouseDown(screen.getByText("Foto ao vivo").closest('[class*="z-[60]"] > div:not([class*="bg-black/60"])'));
    expect(fechar).toHaveBeenCalledTimes(3);
  });

  it("mouseDown, mouseUp e clique em Capturar capturam 1x e não fecham a janela", () => {
    const fechar = vi.fn();
    const capturar = vi.fn();
    render(
      <ProcedureCameraWidget
        {...modal({ closePhotoModal: fechar, capturePhoto: capturar, videoReady: true })}
      />,
    );
    const b = screen.getByRole("button", { name: "Capturar" });
    fireEvent.mouseDown(b);
    fireEvent.mouseUp(b);
    fireEvent.click(b);
    expect(capturar).toHaveBeenCalledTimes(1);
    expect(fechar).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Capturar" })).toBeInTheDocument();
  });

  it("StrictMode: Capturar e Cancelar contam 1", () => {
    const cap = vi.fn();
    const fechar = vi.fn();
    render(
      <StrictMode>
        <ProcedureCameraWidget
          {...modal({
            videoReady: true,
            capturePhoto: cap,
            closePhotoModal: fechar,
          })}
        />
      </StrictMode>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Capturar" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(cap).toHaveBeenCalledTimes(1);
    expect(fechar).toHaveBeenCalledTimes(1);
  });

  it("videoRef recebe o elemento de vídeo", () => {
    const ref = { current: null };
    render(<ProcedureCameraWidget {...modal({ videoRef: ref })} />);
    expect(ref.current).toBeInstanceOf(HTMLVideoElement);
  });
});

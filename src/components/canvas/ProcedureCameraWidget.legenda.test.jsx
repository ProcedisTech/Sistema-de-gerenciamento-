import { StrictMode } from "react";
import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ProcedureCameraWidget } from "./ProcedureCameraWidget.jsx";

describe("ProcedureCameraWidget · legenda e aria", () => {
  it("mostra a legenda de abertura e os três rótulos", async () => {
    render(
      <StrictMode>
        <ProcedureCameraWidget
          visible
          photoModalOpen
          isCameraStarting
          videoReady={false}
          cameraFacing="environment"
          openPhotoModal={vi.fn()}
          closePhotoModal={vi.fn()}
          onToggleCameraFacing={vi.fn()}
        />
      </StrictMode>,
    );
    await waitFor(() => {
      expect(screen.getByText("Abrindo camera...")).toBeInTheDocument();
    });
    expect(
      screen.getByRole("button", { name: "Tirar foto durante o procedimento" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Fechar" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Usar camera frontal" }),
    ).toBeInTheDocument();
  });
});

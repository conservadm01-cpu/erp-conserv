import { describe, expect, it } from "vitest";
import { cnpjCheckDigits, formatCnpj, isHexColor, isValidCnpj, isValidSlug, normalizeCnpj, slugify } from "@/lib/validation";

describe("CNPJ", () => {
  it("valida CNPJ numérico", () => {
    expect(isValidCnpj("11.222.333/0001-81")).toBe(true);
    expect(isValidCnpj("11222333000181")).toBe(true);
    expect(isValidCnpj("11.222.333/0001-82")).toBe(false);
    expect(isValidCnpj("00000000000000")).toBe(false);
    expect(isValidCnpj("123")).toBe(false);
  });

  it("valida CNPJ alfanumérico (IN RFB 2.229/2024)", () => {
    expect(isValidCnpj("12.ABC.345/01DE-35")).toBe(true);
    expect(isValidCnpj("12abc34501de35")).toBe(true);
    expect(isValidCnpj("12.ABC.345/01DE-36")).toBe(false);
    expect(isValidCnpj("12.ABC.345/01DE-3A")).toBe(false);
    expect(cnpjCheckDigits("12ABC34501DE")).toBe("35");
  });

  it("normaliza e formata", () => {
    expect(normalizeCnpj("12.abc.345/01de-35")).toBe("12ABC34501DE35");
    expect(formatCnpj("11222333000181")).toBe("11.222.333/0001-81");
    expect(formatCnpj(null)).toBe("—");
  });
});

describe("marcas", () => {
  it("gera identificador de URL", () => {
    expect(slugify("Exemplo Professional")).toBe("exemplo-professional");
    expect(slugify("  Cabelo & Ação  ")).toBe("cabelo-acao");
    expect(isValidSlug("marca-a")).toBe(true);
    expect(isValidSlug("Marca A")).toBe(false);
    expect(isValidSlug("-marca")).toBe(false);
  });

  it("valida cores", () => {
    expect(isHexColor("#AA3366")).toBe(true);
    expect(isHexColor("#aa336")).toBe(false);
    expect(isHexColor("red")).toBe(false);
  });
});

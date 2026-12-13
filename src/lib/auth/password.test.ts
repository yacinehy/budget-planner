import { describe, expect, it } from "vitest";
import { passwordProblems, safeNextPath } from "./password";

describe("mot de passe", () => {
  it("accepte un mot de passe solide", () => {
    expect(passwordProblems("Budget2026ok")).toEqual([]);
  });
  it("dit précisément ce qui manque", () => {
    expect(passwordProblems("abc")).toEqual(["7 caractère(s)", "une majuscule", "un chiffre"]);
  });
});

describe("redirection après un lien reçu par e-mail", () => {
  it("garde un chemin interne", () => {
    expect(safeNextPath("/nouveau-mot-de-passe")).toBe("/nouveau-mot-de-passe");
  });
  it("refuse une autre adresse", () => {
    expect(safeNextPath("https://pirate.example")).toBe("/");
    expect(safeNextPath("//pirate.example")).toBe("/");
    expect(safeNextPath("/\\pirate.example")).toBe("/");
    expect(safeNextPath(null)).toBe("/");
  });
});

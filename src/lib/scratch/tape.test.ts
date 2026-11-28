import { describe, expect, it } from "vitest";
import { buildTape, firstOverdraftLine, leftShare, type TapeEntry } from "./tape";

const e = (id: string, kind: "out" | "in", amount_cents: number): TapeEntry => ({ id, kind, label: id, amount_cents });

describe("bande de calcul", () => {
  it("part du montant de départ quand il n'y a aucune ligne", () => {
    const t = buildTape(150000, []);
    expect(t.remaining).toBe(150000);
    expect(t.lines).toEqual([]);
  });

  it("déroule le solde ligne après ligne", () => {
    const t = buildTape(150000, [e("loyer", "out", 69000), e("remboursement", "in", 4500), e("courses", "out", 12000)]);
    expect(t.lines.map((l) => l.balance)).toEqual([81000, 85500, 73500]);
    expect(t.lines.map((l) => l.signed)).toEqual([-69000, 4500, -12000]);
    expect(t.totalOut).toBe(81000);
    expect(t.totalIn).toBe(4500);
    expect(t.remaining).toBe(73500);
  });

  it("laisse le solde passer sous zéro", () => {
    const t = buildTape(10000, [e("a", "out", 15000), e("b", "in", 8000)]);
    expect(t.lines[0].balance).toBe(-5000);
    expect(t.remaining).toBe(3000);
    expect(firstOverdraftLine(t)?.entry.id).toBe("a");
  });

  it("ne signale rien tant que le solde reste positif", () => {
    expect(firstOverdraftLine(buildTape(10000, [e("a", "out", 10000)]))).toBeNull();
  });

  it("calcule la part restante du départ", () => {
    expect(leftShare(150000, 37500)).toBe(25);
    expect(leftShare(0, 0)).toBeNull();
    expect(leftShare(10000, -1)).toBeNull();
  });
});

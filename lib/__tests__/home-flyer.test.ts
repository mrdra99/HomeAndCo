import { describe, expect, it } from "vitest";
import flyersJson from "../../content/flyers.json";
import loyaltyJson from "../../content/loyalty.json";
import { FlyerSchema, LoyaltyProgramSchema, type Flyer } from "../content/schemas";
import { archivedFlyers, flyersForHome, formatDateRangeIt, homeFlyer } from "../flyers";
import { isLoyaltyFilled } from "../loyalty";

const d = (iso: string) => new Date(`${iso}T12:00:00Z`);
const fl = (id: string, dal: string, al: string, extra: Partial<Flyer> = {}): Flyer => ({
  id, titolo: id, validoDal: dal, validoAl: al, negozi: "tutti", pagine: [], pdf: null,
  copertina: { src: "/uploads/flyers/x.webp", alt: "" }, provvisorio: false, ...extra,
});

describe("volantino in home: quale mostrare", () => {
  const list = [fl("ottobre", "2026-10-01", "2026-10-31"), fl("dicembre", "2026-12-04", "2026-12-24")];

  it("con un volantino in corso mostra quello, con stato 'current'", () => {
    expect(homeFlyer(list, d("2026-10-15"))).toMatchObject({ status: "current", flyer: { id: "ottobre" } });
  });
  it("estremi inclusivi: primo e ultimo giorno sono in corso", () => {
    expect(homeFlyer(list, d("2026-10-01"))?.status).toBe("current");
    expect(homeFlyer(list, d("2026-10-31"))?.status).toBe("current");
  });
  it("senza volantino in corso mostra il primo in arrivo, con stato 'upcoming'", () => {
    expect(homeFlyer(list, d("2026-11-06"))).toMatchObject({ status: "upcoming", flyer: { id: "dicembre" } });
  });
  it("con piu' volantini in corso sceglie il piu' recente", () => {
    const l = [fl("a", "2026-10-01", "2026-10-31"), fl("b", "2026-10-20", "2026-11-10")];
    expect(homeFlyer(l, d("2026-10-25"))?.flyer.id).toBe("b");
  });
  it("quando tutti sono conclusi restituisce null: mai la copertina di un volantino scaduto", () => {
    expect(homeFlyer(list, d("2027-01-10"))).toBeNull();
    expect(homeFlyer([fl("vecchio", "2026-10-01", "2026-10-31", { archiviato: true })], d("2026-10-15"))).toBeNull();
    expect(homeFlyer([], d("2026-11-06"))).toBeNull();
  });
  it("mostra Natale nel popup come anteprima, poi in corso e infine in archivio; conserva ottobre nello storico", () => {
    const all = FlyerSchema.array().parse(flyersJson);
    expect(homeFlyer(all, d("2026-11-25"))).toMatchObject({ status: "upcoming", flyer: { id: "natale-2026", validoDal: "2026-12-02", validoAl: "2026-12-11" } });
    expect(homeFlyer(all, new Date("2026-12-01T22:59:59Z"))?.status).toBe("upcoming");
    expect(homeFlyer(all, new Date("2026-12-01T23:00:00Z"))).toMatchObject({ status: "current", flyer: { id: "natale-2026" } });
    expect(homeFlyer(all, new Date("2026-12-11T22:59:59Z"))?.status).toBe("current");
    expect(homeFlyer(all, new Date("2026-12-11T23:00:00Z"))).toMatchObject({ status: "upcoming", flyer: { id: "natale-buffet-2026" } });
    expect(archivedFlyers(all, d("2026-11-25")).map((f) => f.id)).toContain("sesto-ottobre-2026");
    expect(archivedFlyers(all, d("2026-12-12")).map((f) => f.id)).toContain("natale-2026");
  });
  it("unisce fronte e retro di Natale in un solo volantino, dal 16 dicembre, senza frase sui negozi", () => {
    const all = FlyerSchema.array().parse(flyersJson);
    const buffet = all.find((f) => f.id === "natale-buffet-2026")!;
    expect(buffet.pagine).toHaveLength(2);
    expect(buffet.negozi).toBe("tutti");
    expect(buffet.mostraNegozi).toBe(false);
    expect(homeFlyer(all, new Date("2026-12-15T22:59:59Z"))?.status).toBe("upcoming");
    expect(homeFlyer(all, new Date("2026-12-15T23:00:00Z"))).toMatchObject({ status: "current", flyer: { id: "natale-buffet-2026" } });
    // Il volantino stampa solo «dal 16 dicembre»: nessuna fine inventata, resta in corso finché non se ne aggiunge una.
    expect(buffet.validoAl).toBeNull();
    expect(formatDateRangeIt(buffet.validoDal, buffet.validoAl)).toBe("dal 16 dicembre 2026");
    expect(homeFlyer(all, d("2026-12-31"))).toMatchObject({ status: "current", flyer: { id: "natale-buffet-2026" } });
    expect(archivedFlyers(all, d("2026-12-31")).map((f) => f.id)).not.toContain("natale-buffet-2026");
    expect(homeFlyer([{ ...buffet, validoAl: "2026-12-24" }], d("2026-12-25"))).toBeNull();
    expect(() => FlyerSchema.parse({ ...buffet, validoDal: null })).toThrow();
  });
  it("non prolunga le offerte e non ripropone ottobre dopo un'edizione successiva", () => {
    const october = fl("ottobre", "2026-10-23", "2026-11-01", { inPrimoPiano: true });
    const november = fl("novembre", "2026-11-25", "2026-11-30");
    expect(homeFlyer([october], d("2026-11-09"))).toMatchObject({ status: "latest", flyer: { validoAl: "2026-11-01" } });
    expect(homeFlyer([october, november], d("2026-11-26"))).toMatchObject({ status: "current", flyer: { id: "novembre" } });
    expect(homeFlyer([october, november], d("2026-12-01"))).toBeNull();
  });
  it("l'aggiornamento del popup non cambia i riquadri della home precedente", () => {
    const all = FlyerSchema.array().parse(flyersJson);
    for (const date of ["2026-11-25", "2026-12-02", "2026-12-12", "2026-12-16"]) {
      expect(homeFlyer(flyersForHome(all), d(date))).toMatchObject({ status: "latest", flyer: { id: "sesto-ottobre-2026" } });
      expect(archivedFlyers(all, d(date)).map((f) => f.id)).toContain("sesto-ottobre-2026");
    }
    expect(flyersForHome(all).some((f) => f.id === "natale-2026" || f.id === "natale-buffet-2026")).toBe(false);
  });
});

describe("carta fedelta': il riquadro compare solo con fatti reali", () => {
  it("oggi il contenuto non ha fatti: niente riquadro in home", () => {
    expect(isLoyaltyFilled(LoyaltyProgramSchema.parse(loyaltyJson))).toBe(false);
  });
  it("vantaggi, passi, costo o regolamento bastano", () => {
    const base = { vantaggi: [], passi: [] };
    expect(isLoyaltyFilled({ ...base, costo: "Gratuita" })).toBe(true);
    expect(isLoyaltyFilled({ ...base, regolamento: "Testo" })).toBe(true);
    expect(isLoyaltyFilled({ ...base, passi: ["Chiedi la carta"] })).toBe(true);
    expect(isLoyaltyFilled({ ...base, vantaggi: [{ titolo: "t", testo: "x", icona: "check" }] })).toBe(true);
    expect(isLoyaltyFilled({ ...base, costo: "", regolamento: "" })).toBe(false);
  });
});

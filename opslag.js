// Bewaart de gegevens op de telefoon (IndexedDB).
// Bij alles wat de app bewaart, zet hij ook een stempel. Staat er bij het schrijven een andere stempel dan dit tabblad kent,
// dan heeft een ander tabblad van de app intussen iets bewaard. Dit tabblad schrijft dan niets meer, anders overschrijft het nieuwe gegevens met oude.
class Verouderd extends Error {}
const WACHT_OP_OPSLAG = 10000;

const opslag = {
  oud: false,                    // Een ander tabblad heeft iets bewaard. Dit tabblad schrijft niets meer.
  gelezen: false,                // Pas na het lezen bij de start mag er geschreven worden.
  rij: Promise.resolve(),        // Schrijven gaat één voor één.
  wie: Math.random().toString(36).slice(2, 10), nummer: 0,

  open() {
    const verbinding = this.klaar ??= new Promise((ok, fout) => {
      const v = indexedDB.open('trainingslog', 1);
      let teLaat = false;
      const wekker = setTimeout(() => { teLaat = true; fout(new Error('De opslag antwoordt niet')); }, WACHT_OP_OPSLAG);
      v.onupgradeneeded = () => v.result.createObjectStore('gegevens');
      v.onsuccess = () => {
        clearTimeout(wekker);
        const db = v.result;
        if (teLaat) return db.close();
        // Verbreekt de telefoon de verbinding, dan maakt de app de volgende keer een nieuwe.
        db.onclose = db.onversionchange = () => this.vergeet(verbinding);
        ok(db);
      };
      v.onerror = () => { clearTimeout(wekker); fout(v.error); };
    });
    return verbinding;
  },
  vergeet(verbinding) {
    if (this.klaar === verbinding) this.klaar = null;
    verbinding.then(db => db.close(), () => {});
  },

  // Doet werk in één transactie: het lukt helemaal of helemaal niet.
  // Op een iPhone raakt de verbinding met de opslag soms kwijt als de app op de achtergrond stond.
  // Daarom volgt na een fout nog één poging met een nieuwe verbinding.
  async doe(soort, werk) {
    for (let poging = 0; ; poging++) {
      const verbinding = this.open();
      try {
        const db = await verbinding;
        return await new Promise((ok, fout) => {
          const t = db.transaction('gegevens', soort);
          const wekker = setTimeout(() => { fout(new Error('De opslag antwoordt niet')); try { t.abort(); } catch {} }, WACHT_OP_OPSLAG);
          let uit;
          t.oncomplete = () => { clearTimeout(wekker); ok(uit); };
          t.onerror = t.onabort = () => { clearTimeout(wekker); fout(t.error || new Error('Afgebroken')); };
          werk(t.objectStore('gegevens'), w => uit = w, fout, t);
        });
      } catch (e) {
        if (e instanceof Verouderd || poging) throw e;
        this.vergeet(verbinding);
      }
    }
  },

  lees(naam) { return this.doe('readonly', (s, klaar) => { s.get(naam).onsuccess = e => klaar(e.target.result); }); },
  // Leest bij de start alles in één keer, met de stempel van dat moment.
  async leesAlles(namen) {
    const uit = {};
    this.stempel = await this.doe('readonly', (s, klaar) => {
      for (const naam of namen) s.get(naam).onsuccess = e => uit[naam] = e.target.result;
      s.get('stempel').onsuccess = e => klaar(e.target.result);
    });
    this.gelezen = true;
    return uit;
  },

  // Voor hulpjes zoals de laatst opgehaalde stand van je groep. Zonder stempel, zodat een ander tabblad er niets van merkt.
  schrijfLos(naam, waarde) { return this.oud ? Promise.resolve() : this.doe('readwrite', s => { s.put(waarde, naam); }); },
  schrijf(naam, waarde) { return this.schrijfAlles({ [naam]: waarde }); },
  schrijfAlles(alles) {
    const klus = this.rij.then(() => this.zet(alles));
    this.rij = klus.catch(() => {});
    return klus;
  },
  async zet(alles) {
    if (this.oud) throw new Verouderd();
    if (!this.gelezen) throw new Error('Nog niet gelezen');
    const nieuw = `${this.wie}-${++this.nummer}`;
    try {
      await this.doe('readwrite', (s, klaar, fout, t) => {
        s.get('stempel').onsuccess = e => {
          if (!this.vanMij(e.target.result)) { fout(new Verouderd()); t.abort(); return; }
          for (const [naam, waarde] of Object.entries(alles)) s.put(waarde, naam);
          s.put(nieuw, 'stempel');
        };
      });
      this.stempel = nieuw;
    } catch (e) {
      if (e instanceof Verouderd) this.isOud();
      throw e;
    }
  },

  // De stempel is nog die van de start, of dit tabblad schreef zelf als laatste.
  // Is er geen stempel meer, dan heeft de telefoon de opslag gewist. Dan is wat dit tabblad nog weet het beste wat er is.
  vanMij(stempel) { return stempel === undefined || stempel === this.stempel || (typeof stempel === 'string' && stempel.startsWith(this.wie + '-')); },
  // Kijkt of een ander tabblad intussen iets heeft bewaard. Staat in de rij, zodat eigen schrijfwerk eerst klaar is.
  kijk() {
    this.rij = this.rij.then(async () => {
      if (!this.gelezen || this.oud) return;
      const stempel = await this.lees('stempel');
      if (!this.vanMij(stempel)) this.isOud();
      else if (stempel === undefined && this.stempel !== undefined) this.leeg?.();
    }).catch(() => {});
    return this.rij;
  },
  isOud() {
    if (this.oud) return;
    this.oud = true;
    this.verouderd?.();
  }
};

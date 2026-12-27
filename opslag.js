// Bewaart de gegevens op de telefoon (IndexedDB).
const opslag = {
  open() {
    this.klaar ??= new Promise((ok, fout) => {
      const v = indexedDB.open('trainingslog', 1);
      v.onupgradeneeded = () => v.result.createObjectStore('gegevens');
      v.onsuccess = () => ok(v.result);
      v.onerror = () => fout(v.error);
    });
    return this.klaar;
  },
  async lees(naam) {
    const db = await this.open();
    return new Promise((ok, fout) => {
      const v = db.transaction('gegevens').objectStore('gegevens').get(naam);
      v.onsuccess = () => ok(v.result);
      v.onerror = () => fout(v.error);
    });
  },
  schrijf(naam, waarde) { return this.schrijfAlles({ [naam]: waarde }); },
  // Schrijft alles in één keer: het lukt helemaal of helemaal niet.
  async schrijfAlles(alles) {
    const db = await this.open();
    return new Promise((ok, fout) => {
      const t = db.transaction('gegevens', 'readwrite');
      for (const [naam, waarde] of Object.entries(alles)) t.objectStore('gegevens').put(waarde, naam);
      t.oncomplete = () => ok();
      t.onerror = t.onabort = () => fout(t.error);
    });
  }
};

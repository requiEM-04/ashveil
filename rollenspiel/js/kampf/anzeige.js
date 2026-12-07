// Anzeige für den Kampf: Waffenleiste unten (Taste, Name, Nachladen), Hinweis zur gewählten Waffe, Ladebalken unter dem Fadenkreuz.
export class Kampfanzeige {
  constructor() {
    const leiste = document.createElement('div');
    leiste.id = 'waffenleiste';
    this.felder = [];
    for (let i = 0; i < 5; i++) {
      const f = document.createElement('div');
      f.className = 'feld';
      f.innerHTML = `<kbd>${i + 1}</kbd><span></span><i></i>`;
      leiste.appendChild(f);
      this.felder.push(f);
    }
    this.hinweis = document.createElement('div');
    this.hinweis.id = 'waffenhinweis';
    this.ladung = document.createElement('div');
    this.ladung.id = 'ladung';
    this.ladung.innerHTML = '<i></i>';
    document.body.append(this.hinweis, leiste, this.ladung);
    this.wahl = -1;
  }

  bild(stand, zielt) {
    if (stand.wahl !== this.wahl) {
      this.wahl = stand.wahl;
      stand.waffen.forEach((w, i) => { this.felder[i].querySelector('span').textContent = w.titel; this.felder[i].classList.toggle('an', i === stand.wahl); });
      this.hinweis.textContent = stand.waffen[stand.wahl].hinweis;
      this.hinweis.classList.remove('neu'); void this.hinweis.offsetWidth; this.hinweis.classList.add('neu');
    }
    stand.waffen.forEach((w, i) => {
      const f = this.felder[i];
      f.querySelector('i').style.transform = `scaleX(${w.laden.toFixed(3)})`;
      f.classList.toggle('laedt', w.laden > 0);
    });
    const l = stand.ladung;
    this.ladung.classList.toggle('an', l > 0.01);
    this.ladung.classList.toggle('voll', l >= 1);
    this.ladung.firstChild.style.transform = `scaleX(${l.toFixed(3)})`;
    document.body.classList.toggle('zielt', !!zielt);
  }
}

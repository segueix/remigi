import { describe, expect, it } from 'vitest';
import { modeFromSharePath, modeShareUrl } from './shareUrl';

describe('adreces de compartir', () => {
  it('distingeix les modalitats i no comparteix el fragment ni la consulta del joc', () => {
    const base = 'https://eltauler.cat/remigi?partida=dia#resum';
    expect(modeShareUrl(base, 'dia')).toBe('https://eltauler.cat/remigi/partida-del-dia/');
    expect(modeShareUrl(base, 'tretigis')).toBe('https://eltauler.cat/remigi/tretigis/');
    expect(modeShareUrl(base, 'remicrack')).toBe('https://eltauler.cat/remigi/remicrack/');
    expect(modeShareUrl(base, 'remidoku')).toBe('https://eltauler.cat/remigi/remidoku/');
    expect(modeShareUrl(base, 'remiquatre')).toBe('https://eltauler.cat/remigi/remiquatre/');
    expect(modeShareUrl(base, 'remiponts')).toBe('https://eltauler.cat/remigi/remiponts/');
    // Preparat per al domini propi: el mateix camí a l'arrel.
    expect(modeShareUrl('https://remigi.cat/', 'remiquatre')).toBe('https://remigi.cat/remiquatre/');
    expect(modeShareUrl(base, 'remicrackdia')).toBe('https://eltauler.cat/remigi/remicrack-del-dia/');
    expect(modeShareUrl(base, 'remiglific')).toBe('https://eltauler.cat/remigi/remiglific/');
  });

  it('detecta el mode a la ruta i no a l’inici del joc', () => {
    expect(modeFromSharePath('/remigi/partida-del-dia/')).toBe('dia');
    expect(modeFromSharePath('/remigi/tretigis/index.html')).toBe('tretigis');
    expect(modeFromSharePath('/tretigis/')).toBe('tretigis');
    expect(modeFromSharePath('/remigi/remicrack/')).toBe('remicrack');
    expect(modeFromSharePath('/remigi/remidoku/index.html')).toBe('remidoku');
    expect(modeFromSharePath('/remigi/remiquatre/')).toBe('remiquatre');
    expect(modeFromSharePath('/remigi/remiponts/')).toBe('remiponts');
    expect(modeFromSharePath('/remigi/remicodi/')).toBe('remicodi');
    expect(modeFromSharePath('/remigi/remicode/')).toBe('remicodi');
    expect(modeFromSharePath('/remigi/remigraons/')).toBe('remigraons');
    expect(modeFromSharePath('/remigi/togans/')).toBe('togans');
    expect(modeFromSharePath('/remigi/remisalts/')).toBe('remisalts');
    expect(modeFromSharePath('/remigi/remicolles/')).toBe('remicolles');
    expect(modeFromSharePath('/remigi/remipiles/')).toBe('remipiles');
    expect(modeFromSharePath('/remigi/remivent/')).toBe('remivent');
    expect(modeFromSharePath('/remigi/remipinya/')).toBe('remipinya');
    expect(modeFromSharePath('/remigi/remisardana/')).toBe('remisardana');
    expect(modeFromSharePath('/remigi/remitruita/')).toBe('remitruita');
    expect(modeFromSharePath('/remigi/remieruga/')).toBe('remieruga');
    expect(modeFromSharePath('/remigi/remimoll/')).toBe('remimoll');
    expect(modeFromSharePath('/remigi/remihort/')).toBe('remihort');
    expect(modeFromSharePath('/remigi/remiplec/')).toBe('remiplec');
    expect(modeFromSharePath('/remigi/remisospita/')).toBe('remisospita');
    expect(modeFromSharePath('/remiquatre/index.html')).toBe('remiquatre');
    expect(modeFromSharePath('/remigi/remicrack-del-dia/')).toBe('remicrackdia');
    expect(modeFromSharePath('/remigi/remiglific/')).toBe('remiglific');
    expect(modeFromSharePath('/remiglific/index.html')).toBe('remiglific');
    expect(modeFromSharePath('/remigi/remicrack/')).toBe('remicrack');
    expect(modeFromSharePath('/remigi/')).toBeNull();
  });
});

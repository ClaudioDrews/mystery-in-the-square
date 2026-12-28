// The plan of Praça Coronel Pedro Osório and the blocks around it, in one place so it can be
// checked and corrected. One unit is about 2 m. North is -z, east is +x.
// Based on the square plan, aerial photos and OpenStreetMap (2026-12-13), checked
// against Street View captures. The real street grid is turned about 21.5°
// clockwise from north; the game squares it up, so "north" here is the side of the Theatro.
// Anything marked "a conferir" is a guess.

export const M = 0.5; // units per metre

// the square: a rounded square of about 140 m, kerb to kerb
export const S = 35; // half size, at the kerb
export const RC = 9; // corner radius at the kerb
export const WALK = 2.6; // perimeter walkway inside the kerb
export const PLAZA = 11.5; // radius of the round plaza around the fountain (OSM benches ring it at 11–13)
export const PATH = 1.4; // half width of the eight paths (about 5.6 m)

// streets
export const STREET = 6.5; // kerb to kerb (about 13 m, with a parking lane by the square)
export const SIDEWALK = 2.2;
export const FRONT = S + STREET + SIDEWALK; // where the building fronts stand
export const EDGE = 60; // half size of the whole diorama

// the side streets that leave the square (centre line and width)
export const CROSS = [
  { side: 'N', at: 10.5, w: 5.2, name: 'Rua Padre Anchieta' },
  { side: 'S', at: 14, w: 5.2, name: 'Rua Padre Anchieta' },
  { side: 'E', at: -2, w: 5.2, name: 'Rua Barão de Butuí' },
  { side: 'W', at: -9, w: 3.2, name: 'Travessa Ismael Soares' },
  { side: 'W', at: 13, w: 3.2, name: 'Travessa Conde de Piratini' },
];

// all four sides are addressed "Praça Coronel Pedro Osório"; the streets that carry on from them
export const STREET_NAMES = {
  N: 'Rua Marechal Floriano', S: 'Rua Lobo da Costa', W: 'Rua XV de Novembro', E: 'Rua Félix da Cunha',
};

// Building fronts along each street, in order: W and E sides from north to south, N and S sides
// from west to east. '|' marks a side street (in the order of CROSS for that side). Widths are
// relative: each run between side streets is stretched to fill its frontage. kind picks the
// builder. Colours from the photos where there is one, otherwise plausible pastel stucco.
export const FRONTS = {
  // west side, facing east (Rex Hotel, then the Bibliotheca and the Paço by the south-west corner)
  W: [
    { kind: 'tower', w: 9, floors: 12, color: '#e9e6df', name: 'Rex Hotel' },
    { kind: 'sobrado', w: 7, color: '#d9c27c', floors: 2 },
    '|',
    { kind: 'sobrado', w: 5.5, color: '#9fb7a8', floors: 2 },
    { kind: 'sobrado', w: 6, color: '#e4c9a6', floors: 1 },
    '|',
    { kind: 'bibliotheca', w: 11, name: 'Bibliotheca Pública Pelotense' },
    { kind: 'paco', w: 10, name: 'Paço Municipal' },
  ],
  // south side, facing north: the old Banco do Brasil at the corner, the Grande Hotel on the
  // corner of Padre Anchieta, the houses nº 1 and 3 by the south-east corner
  S: [
    { kind: 'banco', w: 8, name: 'antigo Banco do Brasil' },
    { kind: 'sobrado', w: 6, color: '#a9b9c9', floors: 2 },
    { kind: 'sobrado', w: 5.5, color: '#e2b8b0', floors: 2 },
    { kind: 'tower', w: 7, floors: 9, color: '#e4e0d8' },
    { kind: 'hotel', w: 12, name: 'Grande Hotel' },
    '|',
    { kind: 'sobrado', w: 7, color: '#e8d6b0', floors: 2 },
    { kind: 'geminadas', w: 10, name: 'casas nº 1 e 3' },
  ],
  // east side, facing west: the old funeral house, Barão de Butuí, then Casarões 8, 6 and 2
  E: [
    { kind: 'tower', w: 8, floors: 8, color: '#cfd3d6' },
    { kind: 'pompas', w: 7, name: 'Casa de Pompas Fúnebres Moreira Lopes' },
    { kind: 'sobrado', w: 6, color: '#e7cf94', floors: 2 },
    '|',
    { kind: 'casarao8', w: 10, name: 'Casarão 8, Museu do Doce' },
    { kind: 'casarao6', w: 11, name: 'Casarão 6' },
    { kind: 'casarao2', w: 11, name: 'Casarão 2, Centro Cultural Adail Bento Costa' },
  ],
  // north side, facing south: the Theatro Sete de Abril and two banks, Padre Anchieta, then the
  // Clube Caixeiral and the Casa da Banha at the north-east corner
  N: [
    { kind: 'sobrado', w: 6, color: '#c9b089', floors: 2 },
    { kind: 'theatro', w: 11, name: 'Theatro Sete de Abril' },
    { kind: 'sobrado', w: 5, color: '#d7a9a0', floors: 2, name: 'Santander' },
    { kind: 'tower', w: 8, floors: 10, color: '#e1ddd4', name: 'Bradesco' },
    '|',
    { kind: 'caixeiral', w: 10, name: 'Clube Caixeiral' },
    { kind: 'sobrado', w: 8, color: '#e6dcc0', floors: 2, name: 'Casa da Banha' },
  ],
};

// Monuments and other things inside the square. x, z in units; rot in degrees (0 faces +z).
export const MONUMENTS = [
  { kind: 'coronel', x: -28.5, z: -0.8, rot: 90, name: 'Monumento ao Coronel Pedro Osório' },
  { kind: 'maes', x: 12.5, z: 4.8, rot: -100, name: 'Monumento às Mães' },
  { kind: 'banheiro', x: 19, z: 8.5, rot: 0, name: 'banheiro' },
  { kind: 'parquinho', x: 28, z: 10, rot: 0, name: 'parquinho infantil' },
  { kind: 'relogio', x: 1, z: -27.5, rot: 180, name: 'Relógio Solar' },
  { kind: 'brusque', x: -9, z: -30.5, rot: 0, name: 'Dr. Brusque Filho' },
  { kind: 'urbano', x: 19.5, z: -30.5, rot: 0, name: 'Dr. Urbano Garcia' },
  { kind: 'simoes', x: -29.2, z: 29.2, rot: -45, name: 'João Simões Lopes Neto' },
  { kind: 'amarante', x: -26.6, z: 26.6, rot: -45, name: 'Dr. Francisco de Paula Amarante' },
  { kind: 'yolanda', x: 3, z: 29.5, rot: 180, name: 'coluna de Yolanda Pereira e roseiral' },
  { kind: 'busto', x: -12, z: 22, rot: 30, name: 'busto de Domingos José de Almeida' },
  { kind: 'busto', x: 13, z: -25, rot: -150, name: 'busto do Dr. Miguel Barcellos' },
  { kind: 'banca', x: -30.4, z: -30.4, rot: -45, name: 'banca de revistas' },
  { kind: 'pipoca', x: 6.2, z: 8.6, rot: -30, name: 'carrinho de pipoca' },
];

// the turtle pond, from its OpenStreetMap outline (about 40 × 25 m, long axis to the north-east),
// with the island from the plan; an X-pattern iron fence and a path ring it
export const POND = { x: 23.6, z: -12.6, rx: 9.2, rz: 5.8, rot: -0.91, ring: 1.3, island: { x: 1.2, z: 0.6, r: 1.5 } };

// small round paved spots: the plan shows one on the west path and one at the north kerb
export const NICHES = [
  { x: -28.5, z: -0.8, r: 4.2 }, // Coronel Pedro Osório, on the west path (OSM)
  { x: -9, z: -30, r: 3.8 }, // Brusque Filho, by the Theatro (a conferir)
  { x: 19.5, z: -30, r: 3.4 }, // Urbano Garcia, in front of the Clube Caixeiral (a conferir)
  { x: 1, z: -27.5, r: 3 }, // the sundial (OSM)
  { x: 3, z: 29, r: 4.4 }, // esplanade by the Grande Hotel, Yolanda Pereira's column (a conferir)
];

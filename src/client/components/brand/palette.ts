// Màu vẽ của các tranh SVG trong bộ nhận diện, chép từ docs/design/*.dc.html.
// SVG dùng mã hex trực tiếp (không qua biến CSS) để bản tĩnh trong index.html cũng hiện đúng.
// Sáu nhóm đầu trùng với token trong styles/index.css; đổi token thì đổi cả ở đây.

export const ART = {
  ink: '#23201C',
  paper: '#F6EFE0',
  paperRaised: '#FFFBF2',
  son: '#B8322A',
  nui: '#2F6B5E',
  nuiMid: '#6E9E8A',
  nuiPale: '#B9D1C2',
  menLam: '#2B5C8A',
  coi: '#ECDBA9',
  coiLine: '#D3B979',

  // Chỉ dùng trong tranh
  paperFibre: '#E6D8BC',
  paperSpeck: '#E2D3B6',
  coiFaded: '#DCC48B',
  sky: '#F3E6CC',
  sun: '#E9B44C',
  water: '#8FBCC2',
  paddy: '#E3B341',
  paddyLine: '#C9962A',
  paddyShoot: '#7E8A2C',
  boat: '#6B4423',
  rower: '#6E5136',
  skin: '#E9C9A3',
  conicalHat: '#EFDCA6',
  porcelain: '#FFFFFF',
  herb: '#4F8A3E',
  chopstick: '#9E2A22',
} as const;

/** Màu thức ăn trên bát cơm, chọn theo `dish.id % 10` (PLAN mục 14.4). */
export const BOWL_TOPPINGS = [
  '#A8552E',
  '#8C5A2B',
  '#D49A3A',
  '#C9472F',
  '#C98A3A',
  '#A33E26',
  '#E1B43C',
  '#D9A441',
  '#6E7F3A',
  '#7A3F27',
] as const;

export type BowlTopping = (typeof BOWL_TOPPINGS)[number];

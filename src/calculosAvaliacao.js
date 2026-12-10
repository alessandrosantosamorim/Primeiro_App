export const SKINFOLDS = [
  ['tricipital', 'Tricipital'],
  ['subescapular', 'Subescapular'],
  ['biceps', 'Bíceps'],
  ['suprailiaca', 'Suprailíaca'],
  ['peitoral', 'Peitoral'],
  ['axilarMedia', 'Axilar média'],
  ['abdominal', 'Abdominal'],
  ['coxa', 'Coxa'],
  ['panturrilha', 'Panturrilha'],
];

export const PERIMETERS = [
  ['bracoDireito', 'Braço direito'], ['bracoEsquerdo', 'Braço esquerdo'],
  ['bracoContraidoDireito', 'Braço direito contraído'], ['bracoContraidoEsquerdo', 'Braço esquerdo contraído'],
  ['torax', 'Tórax'], ['cintura', 'Cintura'], ['abdomen', 'Abdômen'], ['quadril', 'Quadril'],
  ['coxaDireita', 'Coxa direita'], ['coxaEsquerda', 'Coxa esquerda'],
  ['panturrilhaDireita', 'Panturrilha direita'], ['panturrilhaEsquerda', 'Panturrilha esquerda'],
];

export function calculateAssessment(values) {
  const folds = SKINFOLDS.map(([key]) => Number(values[key]) || 0);
  const sumFolds = folds.reduce((total, value) => total + value, 0);
  const weight = Number(values.weight) || 0;
  const heightCm = Number(values.height) || 0;
  const heightM = heightCm / 100;
  const bmi = weight > 0 && heightM > 0 ? weight / (heightM * heightM) : null;
  return { sumFolds, bmi };
}

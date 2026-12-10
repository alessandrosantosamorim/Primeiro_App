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
  ['ombros', 'Ombros'],
  ['bracoDireito', 'Braço direito'],
  ['bracoEsquerdo', 'Braço esquerdo'],
  ['bracoContraidoDireito', 'Braço direito contraído'],
  ['bracoContraidoEsquerdo', 'Braço esquerdo contraído'],
  ['cintura', 'Cintura'],
  ['torax', 'Tórax'],
  ['abdomen', 'Abdômen'],
  ['quadril', 'Quadril'],
  ['coxaDireita', 'Coxa direita'],
  ['coxaEsquerda', 'Coxa esquerda'],
  ['panturrilhaDireita', 'Perna direita'],
  ['panturrilhaEsquerda', 'Perna esquerda'],
];

export function calculateAssessment(values) {
  const folds = SKINFOLDS.map(([key]) => Number(values[key]) || 0);
  const sumFolds = folds.reduce((total, value) => total + value, 0);
  const weight = Number(values.weight) || 0;
  const heightM = (Number(values.height) || 0) / 100;
  const bmi = weight > 0 && heightM > 0 ? weight / (heightM * heightM) : null;
  return { sumFolds, bmi };
}

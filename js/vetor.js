// Ponto de entrada do motor em vetor: todas as 12 espécies estão em criaturas.js e corpo-instrumento.js.
import { criarCriaturas } from './criaturas.js?v=3';
export { Mola, SILENCIO } from './vetor-base.js?v=2';
export function criarVetor() { return criarCriaturas(); }

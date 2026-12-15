import {ending, finalScore} from '../dist/core.js';

export function evaluateScore(input) {
  const {year, caught, baseScore, gpa, spec} = input ?? {};
  if (!Number.isInteger(year) || year < 1 || year > 4 ||
      typeof caught !== 'boolean' || (!caught && year !== 4) ||
      !Number.isSafeInteger(baseScore) || baseScore < 0 || baseScore > 4294967295 - 10000 ||
      !Number.isFinite(gpa) || gpa < 0 || gpa > 4.5 ||
      !Number.isFinite(spec) || spec < 0 || spec > 100) return null;
  const id = ending({year,gpa,spec}, caught).id;
  return {ending:id, score:finalScore(baseScore,id), graduated:!caught && id !== 'delay', scoreVersion:4};
}

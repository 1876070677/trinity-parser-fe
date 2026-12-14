// 목표 평점 계산. 화면과 분리해 두어 계산식만 따로 확인할 수 있다.
//
//   필요 평점 = (목표 평점 × 전체 학점 − 현재 평점 × 이수 학점) ÷ 남은 학점
//   전체 학점 = 이수 학점 + 남은 학기 × 학기당 학점

export const GPA_SCALES = [4.5, 4.3, 4.0] as const;
export type GpaScale = (typeof GPA_SCALES)[number];

export interface GpaInput {
  scale: GpaScale;
  currentGpa: number;
  earnedCredits: number;
  targetGpa: number;
  remainingSemesters: number;
  creditsPerSemester: number;
}

export type GpaVerdict =
  | 'achieved' // 남은 학기에 최저점을 받아도 목표 이상
  | 'possible'
  | 'impossible'; // 남은 학기에 만점을 받아도 목표 미달

export interface GpaResult {
  requiredGpa: number;
  remainingCredits: number;
  totalCredits: number;
  /** 남은 학기를 모두 만점으로 마쳤을 때의 졸업 평점 */
  maxFinalGpa: number;
  /** 남은 학기를 지금 평점 그대로 유지했을 때의 졸업 평점 */
  keepFinalGpa: number;
  verdict: GpaVerdict;
  /** 필요한 평점에 가장 가까운 등급(필요 평점 이상인 가장 낮은 등급) */
  gradeHint: string | null;
}

// 가톨릭대학교 학사 기준(4.5 만점) 등급표. 다른 만점은 비율로 환산한다.
const GRADE_TABLE_45: { grade: string; point: number }[] = [
  { grade: 'A+', point: 4.5 },
  { grade: 'A0', point: 4.0 },
  { grade: 'B+', point: 3.5 },
  { grade: 'B0', point: 3.0 },
  { grade: 'C+', point: 2.5 },
  { grade: 'C0', point: 2.0 },
  { grade: 'D+', point: 1.5 },
  { grade: 'D0', point: 1.0 },
];

export type GpaField = keyof Omit<GpaInput, 'scale'>;

/** 입력이 계산 가능한 범위인지 확인하고, 문제가 있는 칸마다 안내 문구를 돌려준다. */
export const validateGpaInput = (input: GpaInput): Partial<Record<GpaField, string>> => {
  const errors: Partial<Record<GpaField, string>> = {};
  const { scale } = input;
  const isNum = (v: number) => Number.isFinite(v);

  if (!isNum(input.currentGpa) || input.currentGpa < 0 || input.currentGpa > scale)
    errors.currentGpa = `0 ~ ${scale} 사이로 입력해주세요.`;
  if (!isNum(input.earnedCredits) || input.earnedCredits < 0 || input.earnedCredits > 300)
    errors.earnedCredits = '0 ~ 300 학점 사이로 입력해주세요.';
  if (!isNum(input.targetGpa) || input.targetGpa <= 0 || input.targetGpa > scale)
    errors.targetGpa = `0 초과 ${scale} 이하로 입력해주세요.`;
  if (!Number.isInteger(input.remainingSemesters) || input.remainingSemesters < 1 || input.remainingSemesters > 12)
    errors.remainingSemesters = '1 ~ 12 학기 사이의 정수로 입력해주세요.';
  if (!isNum(input.creditsPerSemester) || input.creditsPerSemester < 1 || input.creditsPerSemester > 30)
    errors.creditsPerSemester = '1 ~ 30 학점 사이로 입력해주세요.';
  return errors;
};

const round2 = (v: number) => Math.round(v * 100) / 100;

export const calculateGpa = (input: GpaInput): GpaResult => {
  const { scale, currentGpa, earnedCredits, targetGpa, remainingSemesters, creditsPerSemester } = input;
  const remainingCredits = remainingSemesters * creditsPerSemester;
  const totalCredits = earnedCredits + remainingCredits;
  const currentPoints = currentGpa * earnedCredits;

  const rawRequired = (targetGpa * totalCredits - currentPoints) / remainingCredits;
  const requiredGpa = round2(rawRequired);
  const maxFinalGpa = round2((currentPoints + scale * remainingCredits) / totalCredits);
  const keepFinalGpa = round2(currentGpa);

  // 부동소수점 오차로 4.5000001 같은 값이 '불가능'이 되지 않도록 소수 둘째 자리 기준으로 판정한다.
  const verdict: GpaVerdict = requiredGpa <= 0 ? 'achieved' : requiredGpa > scale ? 'impossible' : 'possible';

  const ratio = scale / 4.5;
  const gradeHint =
    verdict === 'possible'
      ? ([...GRADE_TABLE_45].reverse().find(({ point }) => point * ratio >= requiredGpa)?.grade ?? null)
      : null;

  return { requiredGpa, remainingCredits, totalCredits, maxFinalGpa, keepFinalGpa, verdict, gradeHint };
};

import { useEffect, useState, type ReactNode } from 'react';
import { CheckCircle2, Target, TrendingUp, XCircle } from 'lucide-react';

import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import {
  GPA_SCALES,
  calculateGpa,
  validateGpaInput,
  type GpaField,
  type GpaInput,
  type GpaScale,
} from '@/lib/gpa';

// 입력값은 글자 그대로 저장해 두었다가(입력 중인 "3." 같은 값도 지켜야 하므로) 계산할 때만 숫자로 바꾼다.
type FormState = Record<GpaField, string> & { scale: GpaScale };

const STORAGE_KEY = 'gpa-calculator';
const DEFAULT_FORM: FormState = {
  scale: 4.5,
  currentGpa: '',
  earnedCredits: '',
  targetGpa: '',
  remainingSemesters: '',
  creditsPerSemester: '18',
};

// 학기당 수강 학점을 바꿨을 때 필요 평점이 어떻게 달라지는지 비교해 보여 준다.
const CREDIT_SCENARIOS = [15, 18, 21];

const loadForm = (): FormState => {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    if (saved && GPA_SCALES.includes(saved.scale)) return { ...DEFAULT_FORM, ...saved };
  } catch {
    // 저장값이 깨졌으면 처음 상태로 시작한다.
  }
  return DEFAULT_FORM;
};

const toInput = (form: FormState): GpaInput => ({
  scale: form.scale,
  currentGpa: Number(form.currentGpa),
  earnedCredits: Number(form.earnedCredits),
  targetGpa: Number(form.targetGpa),
  remainingSemesters: Number(form.remainingSemesters),
  creditsPerSemester: Number(form.creditsPerSemester),
});

const FIELDS: { id: GpaField; label: string; placeholder: string; step: string; suffix?: string }[] = [
  { id: 'currentGpa', label: '현재 평점', placeholder: '3.62', step: '0.01' },
  { id: 'earnedCredits', label: '이수 학점', placeholder: '72', step: '1', suffix: '학점' },
  { id: 'targetGpa', label: '목표 평점', placeholder: '4.00', step: '0.01' },
  { id: 'remainingSemesters', label: '남은 학기', placeholder: '4', step: '1', suffix: '학기' },
  { id: 'creditsPerSemester', label: '학기당 학점', placeholder: '18', step: '1', suffix: '학점' },
];

function Stat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="bg-white border border-gray-200/60 rounded-xl px-3 py-2 shadow-2xs">
      <dt className="text-[10px] font-medium text-gray-500">{label}</dt>
      <dd className="text-sm font-bold text-gray-900 mt-0.5 tabular-nums">{value}</dd>
    </div>
  );
}

function GpaCalculator() {
  // state.
  const [form, setForm] = useState<FormState>(loadForm);

  // 입력값을 저장해 다음 방문 때 다시 쓰지 않아도 되게 한다.
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(form));
    } catch {
      // 저장 공간을 쓸 수 없으면 이번 방문 동안만 유지한다.
    }
  }, [form]);

  const isComplete = FIELDS.every(({ id }) => form[id].trim() !== '');
  const input = toInput(form);
  const errors = isComplete ? validateGpaInput(input) : {};
  const hasError = Object.keys(errors).length > 0;
  const result = isComplete && !hasError ? calculateGpa(input) : null;

  const setField = (id: GpaField, value: string) => setForm((prev) => ({ ...prev, [id]: value }));

  // 필요 평점을 만점 대비 막대로 보여 준다. 목표를 이미 넘었거나 불가능하면 양 끝에 붙인다.
  const barPercent = result ? Math.max(0, Math.min(100, (result.requiredGpa / form.scale) * 100)) : 0;

  return (
    <div className="space-y-4 p-1 pr-2">
      {/* 만점 기준 */}
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-gray-500">지금까지의 평점과 이수 학점을 입력하세요.</p>
        <div role="radiogroup" aria-label="만점 기준" className="flex bg-sub-background border border-black/[0.04] rounded-xl p-0.5 shrink-0">
          {GPA_SCALES.map((scale) => (
            <button
              key={scale}
              type="button"
              role="radio"
              aria-checked={form.scale === scale}
              onClick={() => setForm((prev) => ({ ...prev, scale }))}
              className={cn(
                'px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer',
                form.scale === scale ? 'bg-gray-900 text-white shadow-xs' : 'text-gray-500 hover:text-gray-900'
              )}
            >
              {scale.toFixed(1)}
            </button>
          ))}
        </div>
      </div>

      {/* 입력 */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
        {FIELDS.map(({ id, label, placeholder, step, suffix }) => (
          <label
            key={id}
            htmlFor={`gpa-${id}`}
            className={cn(
              'block bg-sub-background border border-black/[0.04] p-2.5 rounded-2xl focus-within:bg-white focus-within:border-gray-300 focus-within:ring-2 focus-within:ring-black/5 transition-all duration-200',
              errors[id] && 'border-rose-200 bg-rose-50/70'
            )}
          >
            <span className="block text-[11px] font-semibold text-gray-500 mb-0.5">{label}</span>
            <span className="flex items-baseline gap-1">
              <Input
                id={`gpa-${id}`}
                type="number"
                inputMode="decimal"
                min={0}
                step={step}
                placeholder={placeholder}
                value={form[id]}
                onChange={(e) => setField(id, e.target.value)}
                aria-invalid={!!errors[id]}
                aria-describedby={errors[id] ? `gpa-${id}-error` : undefined}
                className="bg-transparent border-none shadow-none p-0 h-auto text-sm font-bold text-gray-900 tabular-nums focus-visible:ring-0 placeholder:text-gray-300 placeholder:font-medium"
              />
              {suffix && <span className="text-[10px] text-gray-400 shrink-0">{suffix}</span>}
            </span>
          </label>
        ))}
      </div>
      {hasError && (
        <ul className="space-y-0.5 px-1">
          {FIELDS.filter(({ id }) => errors[id]).map(({ id, label }) => (
            <li key={id} id={`gpa-${id}-error`} className="text-xs text-rose-500 font-medium">
              {label}: {errors[id]}
            </li>
          ))}
        </ul>
      )}

      {/* 결과 */}
      {!result ? (
        !hasError && (
          <div className="text-center py-6 px-4 bg-sub-background border border-black/[0.04] rounded-2xl">
            <Target className="w-6 h-6 mx-auto text-gray-400 mb-2" />
            <p className="text-xs text-gray-500">다섯 칸을 모두 채우면 남은 학기에 필요한 평점을 계산해 드려요.</p>
          </div>
        )
      ) : (
        <div aria-live="polite" className="bg-sub-background border border-black/[0.04] rounded-2xl p-4 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold text-gray-500">남은 {form.remainingSemesters}학기 동안 필요한 평균 평점</p>
              <p className="mt-1 flex items-baseline gap-1.5">
                <span className="text-3xl font-bold text-gray-900 tracking-tight tabular-nums">
                  {result.verdict === 'achieved' ? '달성' : result.requiredGpa.toFixed(2)}
                </span>
                {result.verdict !== 'achieved' && (
                  <span className="text-sm font-medium text-gray-400">/ {form.scale.toFixed(1)}</span>
                )}
              </p>
            </div>
            <VerdictBadge verdict={result.verdict} gradeHint={result.gradeHint} />
          </div>

          <div className="space-y-1">
            <div className="w-full h-2 bg-gray-200/70 rounded-full overflow-hidden">
              <div
                className={cn(
                  'h-full rounded-full transition-all duration-300',
                  result.verdict === 'impossible' ? 'bg-rose-500' : 'bg-gray-900'
                )}
                style={{ width: `${barPercent}%` }}
              />
            </div>
            <div className="flex justify-between text-[10px] text-gray-400 tabular-nums">
              <span>0</span>
              <span>{form.scale.toFixed(1)}</span>
            </div>
          </div>

          <p className="text-xs text-gray-600 leading-relaxed">
            {result.verdict === 'achieved' &&
              `남은 학기 성적과 상관없이 목표 평점 ${input.targetGpa.toFixed(2)}을(를) 넘습니다.`}
            {result.verdict === 'possible' &&
              `남은 ${result.remainingCredits}학점을 평균 ${result.requiredGpa.toFixed(2)} 이상으로 이수하면 졸업 평점 ${input.targetGpa.toFixed(2)}에 도달합니다.`}
            {result.verdict === 'impossible' &&
              `남은 학기를 모두 만점으로 마쳐도 최대 ${result.maxFinalGpa.toFixed(2)}입니다. 목표를 낮추거나 학기·학점을 늘려 보세요.`}
          </p>

          <dl className="grid grid-cols-3 gap-2">
            <Stat label="졸업 시 총 학점" value={`${result.totalCredits}학점`} />
            <Stat label="남은 학점" value={`${result.remainingCredits}학점`} />
            <Stat label="만점 시 최대 평점" value={result.maxFinalGpa.toFixed(2)} />
          </dl>

          {/* 학기당 학점별 비교 */}
          <div>
            <p className="text-[11px] font-semibold text-gray-500 mb-1.5 flex items-center gap-1">
              <TrendingUp className="w-3 h-3" /> 학기당 학점을 바꾸면
            </p>
            <table className="w-full text-xs">
              <thead>
                <tr className="text-[10px] text-gray-400">
                  <th className="text-left font-medium pb-1">학기당 학점</th>
                  <th className="text-right font-medium pb-1">필요 평점</th>
                </tr>
              </thead>
              <tbody className="tabular-nums">
                {CREDIT_SCENARIOS.map((credits) => {
                  const scenario = calculateGpa({ ...input, creditsPerSemester: credits });
                  const isCurrent = credits === input.creditsPerSemester;
                  return (
                    <tr key={credits} className={cn('border-t border-gray-200/70', isCurrent && 'font-bold')}>
                      <td className="py-1.5 text-gray-700">
                        {credits}학점{isCurrent && <span className="ml-1 text-[10px] text-gray-400 font-medium">(입력값)</span>}
                      </td>
                      <td className={cn('py-1.5 text-right', scenario.verdict === 'impossible' ? 'text-rose-600' : 'text-gray-900')}>
                        {scenario.verdict === 'achieved'
                          ? '달성'
                          : scenario.verdict === 'impossible'
                            ? `불가 (${scenario.requiredGpa.toFixed(2)})`
                            : scenario.requiredGpa.toFixed(2)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

function VerdictBadge({ verdict, gradeHint }: { verdict: 'achieved' | 'possible' | 'impossible'; gradeHint: string | null }) {
  if (verdict === 'impossible') {
    return (
      <span className="flex items-center gap-1 text-[11px] font-bold text-rose-600 bg-white px-2.5 py-1 rounded-lg border border-rose-200/80 shadow-2xs shrink-0">
        <XCircle className="w-3.5 h-3.5" /> 달성 불가
      </span>
    );
  }
  if (verdict === 'achieved') {
    return (
      <span className="flex items-center gap-1 text-[11px] font-bold text-gray-900 bg-white px-2.5 py-1 rounded-lg border border-gray-200/60 shadow-2xs shrink-0">
        <CheckCircle2 className="w-3.5 h-3.5" /> 이미 달성
      </span>
    );
  }
  return (
    <span className="text-[11px] font-semibold text-gray-700 bg-white px-2.5 py-1 rounded-lg border border-gray-200/60 shadow-2xs shrink-0">
      평균 {gradeHint ?? '-'} 이상
    </span>
  );
}

export default GpaCalculator;

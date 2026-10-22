import {
  isOneRepMaxRule,
  type BlockStepRule,
  type PercentWeeksRule,
  type ProgressionRule,
  type RepRange,
  type RepWaveRule,
} from '@athletic/core';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { defaultRule, RULE_TYPES, type RuleType } from '@/entities/program';
import type { FieldErrors } from '@/shared/lib';
import { Button, FieldError, SelectField } from '@/shared/ui';
import { useFieldMessages } from '../lib/errors';

interface Props {
  rule: ProgressionRule;
  onChange: (rule: ProgressionRule) => void;
  /** Relative to the rule (`weeks.0.reps`, `sets`, …). */
  errors: FieldErrors;
}

const num = (s: string) => (s.trim() === '' ? NaN : Number(s));

function NumberBox({
  label,
  value,
  onChange,
  error,
  step = 1,
  hideLabel = false,
}: {
  label: string;
  value: number | undefined;
  onChange: (v: number) => void;
  error?: string;
  step?: number;
  hideLabel?: boolean;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className={hideLabel ? 'sr-only' : 'text-xs text-ink-muted'}>{label}</span>
      <input
        type="number"
        inputMode="decimal"
        step={step}
        value={value === undefined || Number.isNaN(value) ? '' : String(value)}
        onChange={(e) => onChange(num(e.target.value))}
        aria-invalid={error ? true : undefined}
        className="font-numeral tabular-nums h-10 w-20 rounded-xl border border-line bg-surface-sunken px-2 text-center text-ink focus:border-ink focus:outline-none aria-[invalid=true]:border-danger"
      />
    </label>
  );
}

/** Percent of 1RM shown as 60, stored as 0.6. */
function PercentBox(props: {
  label: string;
  value: number | undefined;
  onChange: (v: number) => void;
  error?: string;
  hideLabel?: boolean;
}) {
  return (
    <NumberBox
      {...props}
      value={props.value === undefined ? undefined : Math.round(props.value * 1000) / 10}
      onChange={(v) => props.onChange(v / 100)}
    />
  );
}

function Row({ children, error }: { children: ReactNode; error?: string }) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap items-end gap-2">{children}</div>
      <FieldError>{error}</FieldError>
    </div>
  );
}

/** The form of one progression rule; its shape depends on the rule type. */
export function RuleEditor({ rule, onChange, errors }: Props) {
  const { t } = useTranslation();
  const { msg } = useFieldMessages(errors);
  const intensity = (r: { intensity?: number }) => (
    <NumberBox
      label={t('programForm.intensity')}
      value={r.intensity ?? 1}
      step={0.01}
      onChange={(v) =>
        onChange({ ...r, intensity: Number.isNaN(v) ? undefined : v } as ProgressionRule)
      }
      error={msg('intensity')}
    />
  );
  const sets = (
    <NumberBox
      label={t('programForm.sets')}
      value={rule.sets}
      onChange={(v) => onChange({ ...rule, sets: v })}
      error={msg('sets')}
    />
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="w-full sm:w-72">
          <SelectField
            label={t('programForm.ruleType')}
            value={rule.type}
            onChange={(e) => onChange(defaultRule(e.target.value as RuleType))}
            error={msg('type')}
          >
            {RULE_TYPES.map((type) => (
              <option key={type} value={type}>
                {t(`programForm.type.${type}`)}
              </option>
            ))}
          </SelectField>
        </div>
        {sets}
        {rule.type === 'double' && (
          <>
            <NumberBox
              label={t('programForm.repsMin')}
              value={rule.repsMin}
              onChange={(v) => onChange({ ...rule, repsMin: v })}
              error={msg('repsMin')}
            />
            <NumberBox
              label={t('programForm.repsMax')}
              value={rule.repsMax}
              onChange={(v) => onChange({ ...rule, repsMax: v })}
              error={msg('repsMax')}
            />
          </>
        )}
        {(rule.type === 'straight' || rule.type === 'percentWeeks' || rule.type === 'linear') && (
          <NumberBox
            label={t('programForm.reps')}
            value={rule.reps}
            onChange={(v) => onChange({ ...rule, reps: v })}
            error={msg('reps')}
          />
        )}
        {isOneRepMaxRule(rule) && rule.type !== 'percentWeeks' && intensity(rule)}
      </div>
      {[msg('sets'), msg('reps'), msg('repsMin'), msg('repsMax'), msg('intensity')]
        .filter(Boolean)
        .map((m) => (
          <FieldError key={m}>{m}</FieldError>
        ))}
      {isOneRepMaxRule(rule) && rule.type !== 'percentWeeks' && (
        <p className="-mt-2 text-xs text-ink-muted">{t('programForm.intensityHint')}</p>
      )}
      {!isOneRepMaxRule(rule) && (
        <p className="-mt-2 text-xs text-ink-muted">
          {t(`programForm.weightRuleHint.${rule.type}`)}
        </p>
      )}

      {rule.type === 'repWave' && <Weeks rule={rule} onChange={onChange} errors={errors} />}
      {rule.type === 'blockStep' && <RepsByBlock rule={rule} onChange={onChange} errors={errors} />}
      {rule.type === 'percentWeeks' && <Percents rule={rule} onChange={onChange} errors={errors} />}
    </div>
  );
}

type Week = RepWaveRule['weeks'][number];

function Weeks({
  rule,
  onChange,
  errors,
}: {
  rule: RepWaveRule;
  onChange: (r: RepWaveRule) => void;
  errors: FieldErrors;
}) {
  const { t } = useTranslation();
  const { msg } = useFieldMessages(errors);
  const setWeek = (i: number, w: Week) =>
    onChange({ ...rule, weeks: rule.weeks.map((x, j) => (j === i ? w : x)) });
  const range = (w: Week): RepRange => ('reps' in w && w.reps ? w.reps : [5, 5]);

  return (
    <div className="flex flex-col gap-2">
      {rule.weeks.map((w, i) => {
        const deload = 'deload' in w;
        const p = `weeks.${String(i)}`;
        return (
          <Row
            key={i}
            error={msg(`${p}.reps`) ?? msg(`${p}.percent`) ?? msg(`${p}.sets`) ?? msg(p)}
          >
            <span className="w-16 pb-2.5 text-sm text-ink-muted">
              {t('programForm.week', { n: i + 1 })}
            </span>
            <label className="flex items-center gap-2 pb-2.5 text-sm">
              <input
                type="checkbox"
                checked={deload}
                onChange={(e) =>
                  setWeek(i, e.target.checked ? { deload: true, percent: 0.6 } : { reps: range(w) })
                }
                className="size-4 accent-success"
              />
              {t('programForm.deload')}
            </label>
            {deload ? (
              <>
                <PercentBox
                  hideLabel
                  label={t('programForm.percent')}
                  value={'percent' in w ? w.percent : 0.6}
                  onChange={(v) => setWeek(i, { ...w, deload: true, percent: v })}
                  error={msg(`${p}.percent`)}
                />
                <span className="pb-2.5 text-sm text-ink-muted">%</span>
              </>
            ) : (
              <>
                <NumberBox
                  hideLabel
                  label={t('programForm.repsFrom')}
                  value={range(w)[0]}
                  onChange={(v) => setWeek(i, { reps: [v, range(w)[1]] })}
                  error={msg(`${p}.reps`)}
                />
                <span aria-hidden className="pb-2.5 text-ink-muted">
                  –
                </span>
                <NumberBox
                  hideLabel
                  label={t('programForm.repsTo')}
                  value={range(w)[1]}
                  onChange={(v) => setWeek(i, { reps: [range(w)[0], v] })}
                  error={msg(`${p}.reps`)}
                />
              </>
            )}
            <button
              type="button"
              aria-label={t('programForm.removeWeek', { n: i + 1 })}
              onClick={() => onChange({ ...rule, weeks: rule.weeks.filter((_, j) => j !== i) })}
              className="mb-1 grid size-9 place-items-center rounded-full text-ink-muted hover:bg-surface-sunken hover:text-ink"
            >
              ×
            </button>
          </Row>
        );
      })}
      <FieldError>{msg('weeks')}</FieldError>
      <Button
        type="button"
        variant="secondary"
        className="self-start"
        onClick={() => onChange({ ...rule, weeks: [...rule.weeks, { reps: [5, 5] }] })}
      >
        {t('programForm.addWeek')}
      </Button>
    </div>
  );
}

function NumberList({
  label,
  item,
  values,
  onChange,
  errors,
  path,
  percent = false,
  addLabel,
  removeLabel,
  fresh,
}: {
  label: string;
  item: (n: number) => string;
  values: readonly number[];
  onChange: (values: number[]) => void;
  errors: FieldErrors;
  path: string;
  percent?: boolean;
  addLabel: string;
  removeLabel: (n: number) => string;
  fresh: number;
}) {
  const { msg } = useFieldMessages(errors);
  const Box = percent ? PercentBox : NumberBox;
  const firstError = values.map((_, i) => msg(`${path}.${String(i)}`)).find(Boolean) ?? msg(path);
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-sm text-ink-muted">{label}</legend>
      <div className="flex flex-wrap items-end gap-2">
        {values.map((v, i) => (
          <div key={i} className="flex items-end gap-0.5">
            <Box
              label={item(i + 1)}
              value={v}
              onChange={(x) => onChange(values.map((y, j) => (j === i ? x : y)))}
              error={msg(`${path}.${String(i)}`)}
            />
            <button
              type="button"
              aria-label={removeLabel(i + 1)}
              onClick={() => onChange(values.filter((_, j) => j !== i))}
              className="mb-0.5 grid size-9 place-items-center rounded-full text-ink-muted hover:bg-surface-sunken hover:text-ink"
            >
              ×
            </button>
          </div>
        ))}
        <Button
          type="button"
          variant="secondary"
          onClick={() => onChange([...values, values.at(-1) ?? fresh])}
        >
          {addLabel}
        </Button>
      </div>
      <FieldError>{firstError}</FieldError>
    </fieldset>
  );
}

function RepsByBlock({
  rule,
  onChange,
  errors,
}: {
  rule: BlockStepRule;
  onChange: (r: BlockStepRule) => void;
  errors: FieldErrors;
}) {
  const { t } = useTranslation();
  return (
    <NumberList
      label={t('programForm.repsByBlock')}
      item={(n) => t('programForm.block', { n })}
      values={rule.repsByBlock}
      onChange={(repsByBlock) => onChange({ ...rule, repsByBlock })}
      errors={errors}
      path="repsByBlock"
      addLabel={t('programForm.addBlock')}
      removeLabel={(n) => t('programForm.removeBlock', { n })}
      fresh={8}
    />
  );
}

function Percents({
  rule,
  onChange,
  errors,
}: {
  rule: PercentWeeksRule;
  onChange: (r: PercentWeeksRule) => void;
  errors: FieldErrors;
}) {
  const { t } = useTranslation();
  return (
    <NumberList
      label={t('programForm.percents')}
      item={(n) => t('programForm.week', { n })}
      values={rule.percents}
      onChange={(percents) => onChange({ ...rule, percents })}
      errors={errors}
      path="percents"
      percent
      addLabel={t('programForm.addWeek')}
      removeLabel={(n) => t('programForm.removeWeek', { n })}
      fresh={0.7}
    />
  );
}

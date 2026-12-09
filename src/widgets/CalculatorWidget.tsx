import React, { useState } from 'react';
import { History, Trash2 } from 'lucide-react';
import { useApp } from '../state/AppContext';
import { evaluateCalculatorBinary } from '../state/domain';

export const CalculatorWidget: React.FC = () => {
  const { state, t, updateCalculatorHistory } = useApp();
  const history = state.widgets.calculatorHistory;

  const [display, setDisplay] = useState<string>('0');
  const [accumulator, setAccumulator] = useState<number | null>(null);
  const [pendingOp, setPendingOp] = useState<string | null>(null);
  const [resetOnNextDigit, setResetOnNextDigit] = useState<boolean>(false);
  const [showHistory, setShowHistory] = useState<boolean>(false);

  const inputDigit = (digit: string) => {
    if (resetOnNextDigit || display === 'Error') {
      setDisplay(digit === '.' ? '0.' : digit);
      setResetOnNextDigit(false);
      return;
    }
    if (digit === '.' && display.includes('.')) return;
    if (display.replace(/[-.]/g, '').length >= 12) return;
    setDisplay((prev) => (prev === '0' && digit !== '.' ? digit : prev + digit));
  };

  const handleClear = () => {
    setDisplay('0');
    setAccumulator(null);
    setPendingOp(null);
    setResetOnNextDigit(false);
  };

  const handleBackspace = () => {
    if (resetOnNextDigit || display === 'Error') {
      setDisplay('0');
      setResetOnNextDigit(false);
      return;
    }
    if (display.length <= 1 || (display.length === 2 && display.startsWith('-'))) {
      setDisplay('0');
    } else {
      setDisplay((prev) => prev.slice(0, -1));
    }
  };

  const handleToggleSign = () => {
    const val = parseFloat(display);
    if (!Number.isFinite(val) || val === 0) return;
    setDisplay(String(Number((val * -1).toPrecision(12))));
  };

  const handlePercent = () => {
    const val = parseFloat(display);
    if (!Number.isFinite(val)) {
      handleClear();
      return;
    }
    setDisplay(String(Number((val / 100).toPrecision(10))));
  };

  const handleOperator = (nextOp: string) => {
    const parsedInput = parseFloat(display);
    const inputValue = Number.isFinite(parsedInput) ? parsedInput : 0;

    if (accumulator === null) {
      setAccumulator(inputValue);
    } else if (pendingOp && !resetOnNextDigit) {
      const result = evaluateCalculatorBinary(accumulator, inputValue, pendingOp);
      const isErr = !Number.isFinite(result);
      const formatted = isErr ? 'Error' : String(result);
      setDisplay(formatted);
      setAccumulator(isErr ? null : result);
      if (!isErr) {
        const entry = `${accumulator} ${pendingOp} ${inputValue} = ${result}`;
        updateCalculatorHistory([entry, ...history.slice(0, 7)]);
      }
    }

    setResetOnNextDigit(true);
    setPendingOp(nextOp);
  };

  const handleEquals = () => {
    if (accumulator === null || !pendingOp) return;
    const parsedInput = parseFloat(display);
    if (!Number.isFinite(parsedInput)) {
      handleClear();
      return;
    }
    const result = evaluateCalculatorBinary(accumulator, parsedInput, pendingOp);
    const isErr = !Number.isFinite(result);
    const formatted = isErr ? 'Error' : String(result);
    setDisplay(formatted);
    if (!isErr) {
      const entry = `${accumulator} ${pendingOp} ${parsedInput} = ${result}`;
      updateCalculatorHistory([entry, ...history.slice(0, 7)]);
    }
    setAccumulator(null);
    setPendingOp(null);
    setResetOnNextDigit(true);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable)
    ) {
      return;
    }

    if (e.key >= '0' && e.key <= '9') {
      e.preventDefault();
      inputDigit(e.key);
    } else if (e.key === '.' || e.key === ',') {
      e.preventDefault();
      inputDigit('.');
    } else if (e.key === '+' || e.key === '-') {
      e.preventDefault();
      handleOperator(e.key);
    } else if (e.key === '*') {
      e.preventDefault();
      handleOperator('×');
    } else if (e.key === '/') {
      e.preventDefault();
      handleOperator('÷');
    } else if (e.key === 'Enter' || e.key === '=') {
      e.preventDefault();
      handleEquals();
    } else if (e.key === 'Backspace') {
      e.preventDefault();
      handleBackspace();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      handleClear();
    }
  };

  return (
    <div
      tabIndex={0}
      onKeyDown={handleKeyDown}
      aria-label={t.widgets.calculator.name}
      className="rounded-3xl p-4 select-none h-full flex flex-col justify-between outline-none macos-accent-ring"
    >
      {/* Header & History Toggle */}
      <div className="flex items-center justify-between mb-1 pr-7">
        <span className="text-xs font-semibold macos-text-secondary">
          {t.widgets.calculator.name}
        </span>
        <button
          type="button"
          onClick={() => setShowHistory((prev) => !prev)}
          aria-label={t.widgets.calculator.history}
          className={`p-1 rounded-lg text-xs flex items-center gap-1 cursor-pointer transition-colors ${
            showHistory
              ? 'macos-accent-bg'
              : 'macos-row-hover macos-text-secondary'
          }`}
        >
          <History className="w-3.5 h-3.5" />
        </button>
      </div>

      {showHistory ? (
        <div className="flex-1 flex flex-col justify-between min-h-[168px]">
          <div className="space-y-1 overflow-y-auto max-h-36 pr-1">
            {history.length === 0 ? (
              <div className="text-xs macos-text-muted py-6 text-center">—</div>
            ) : (
              history.map((item, idx) => (
                <div
                  key={`${idx}-${item}`}
                  className="macos-input-surface text-xs font-mono tabular-nums px-2 py-1 rounded-lg truncate"
                >
                  {item}
                </div>
              ))
            )}
          </div>
          {history.length > 0 && (
            <button
              type="button"
              onClick={() => updateCalculatorHistory([])}
              className="mt-2 inline-flex items-center justify-center gap-1 text-[11px] text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
            >
              <Trash2 className="w-3 h-3" />
              <span>{t.widgets.calculator.clearHistory}</span>
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Display Screen */}
          <div className="macos-input-surface rounded-2xl px-3 py-2 mb-2.5 text-right">
            <div className="text-[10px] font-mono tabular-nums macos-text-muted h-3.5">
              {accumulator !== null && pendingOp ? `${accumulator} ${pendingOp}` : ''}
            </div>
            <div
              data-testid="calculator-display"
              className="text-xl font-bold font-mono tabular-nums truncate macos-text-primary"
            >
              {display}
            </div>
          </div>

          {/* Classic macOS Calculator Grid using --calc-btn-bg, --calc-btn-fn-bg, --calc-btn-op-bg */}
          <div className="grid grid-cols-4 gap-1.5 text-xs font-semibold">
            <button
              type="button"
              onClick={handleClear}
              data-testid="calc-btn-ac"
              className="macos-calc-btn-fn py-2 rounded-xl cursor-pointer"
            >
              AC
            </button>
            <button
              type="button"
              onClick={handleToggleSign}
              className="macos-calc-btn-fn py-2 rounded-xl cursor-pointer"
            >
              ±
            </button>
            <button
              type="button"
              onClick={handlePercent}
              className="macos-calc-btn-fn py-2 rounded-xl cursor-pointer"
            >
              %
            </button>
            <button
              type="button"
              onClick={() => handleOperator('÷')}
              data-testid="calc-btn-op-div"
              className={`macos-calc-btn-op py-2 rounded-xl cursor-pointer ${
                pendingOp === '÷' ? 'ring-2 ring-[var(--text-primary)] brightness-110' : ''
              }`}
            >
              ÷
            </button>

            {['7', '8', '9'].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => inputDigit(d)}
                data-testid={`calc-btn-${d}`}
                className="macos-calc-btn py-2 rounded-xl font-mono cursor-pointer"
              >
                {d}
              </button>
            ))}
            <button
              type="button"
              onClick={() => handleOperator('×')}
              data-testid="calc-btn-op-mul"
              className={`macos-calc-btn-op py-2 rounded-xl cursor-pointer ${
                pendingOp === '×' ? 'ring-2 ring-[var(--text-primary)] brightness-110' : ''
              }`}
            >
              ×
            </button>

            {['4', '5', '6'].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => inputDigit(d)}
                data-testid={`calc-btn-${d}`}
                className="macos-calc-btn py-2 rounded-xl font-mono cursor-pointer"
              >
                {d}
              </button>
            ))}
            <button
              type="button"
              onClick={() => handleOperator('-')}
              data-testid="calc-btn-op-sub"
              className={`macos-calc-btn-op py-2 rounded-xl cursor-pointer ${
                pendingOp === '-' ? 'ring-2 ring-[var(--text-primary)] brightness-110' : ''
              }`}
            >
              −
            </button>

            {['1', '2', '3'].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => inputDigit(d)}
                data-testid={`calc-btn-${d}`}
                className="macos-calc-btn py-2 rounded-xl font-mono cursor-pointer"
              >
                {d}
              </button>
            ))}
            <button
              type="button"
              onClick={() => handleOperator('+')}
              data-testid="calc-btn-op-add"
              className={`macos-calc-btn-op py-2 rounded-xl cursor-pointer ${
                pendingOp === '+' ? 'ring-2 ring-[var(--text-primary)] brightness-110' : ''
              }`}
            >
              +
            </button>

            <button
              type="button"
              onClick={() => inputDigit('0')}
              data-testid="calc-btn-0"
              className="macos-calc-btn col-span-2 py-2 rounded-xl font-mono cursor-pointer"
            >
              0
            </button>
            <button
              type="button"
              onClick={() => inputDigit('.')}
              className="macos-calc-btn py-2 rounded-xl font-mono cursor-pointer"
            >
              .
            </button>
            <button
              type="button"
              onClick={handleEquals}
              data-testid="calc-btn-op-eq"
              className="macos-calc-btn-op py-2 rounded-xl cursor-pointer"
            >
              =
            </button>
          </div>
        </>
      )}
    </div>
  );
};

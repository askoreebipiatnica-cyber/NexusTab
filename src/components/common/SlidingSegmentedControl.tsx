import React from 'react';
import { useSlidingPill } from '../../hooks/useSlidingPill';

export interface SlidingSegmentOption<T extends string> {
  value: T;
  label: string;
  testId?: string;
}

interface SlidingSegmentedControlProps<T extends string> {
  options: Array<SlidingSegmentOption<T>>;
  value: T | null;
  onChange: (value: T) => void;
  disabled?: boolean;
  ariaLabel?: string;
  groupTestId?: string;
  indicatorTestId?: string;
  className?: string;
  buttonClassName?: string;
  pillRadiusClass?: string;
}

export function SlidingSegmentedControl<T extends string>({
  options,
  value,
  onChange,
  disabled = false,
  ariaLabel,
  groupTestId,
  indicatorTestId,
  className = '',
  buttonClassName = 'px-3 py-1.5 rounded-lg text-xs font-medium',
  pillRadiusClass = 'rounded-lg',
}: SlidingSegmentedControlProps<T>) {
  const activeKey = disabled ? null : value;
  const labelsSignature = options.map((o) => `${o.value}:${o.label}`).join('|');

  const { containerRef, registerItem, pillStyle, isIndicatorActive, hasAnimated } =
    useSlidingPill<HTMLDivElement>({
      activeKey,
      deps: [labelsSignature],
      hidden: disabled || activeKey === null,
    });

  return (
    <div
      ref={containerRef}
      role="group"
      aria-label={ariaLabel}
      data-testid={groupTestId}
      className={`sliding-pill-track macos-input-surface inline-flex items-center p-1 rounded-xl gap-1 ${className}`}
    >
      <span
        aria-hidden="true"
        data-testid={indicatorTestId}
        data-pill-ready={hasAnimated ? 'true' : 'false'}
        style={pillStyle}
        className={`sliding-pill-indicator ${pillRadiusClass}`}
      />
      {options.map((opt) => {
        const isActive = !disabled && value === opt.value;
        return (
          <button
            key={opt.value}
            ref={registerItem(opt.value)}
            type="button"
            disabled={disabled}
            aria-pressed={isActive}
            data-testid={opt.testId}
            onClick={() => onChange(opt.value)}
            className={`sliding-pill-tab whitespace-nowrap ${buttonClassName} ${
              disabled ? 'cursor-not-allowed' : 'cursor-pointer'
            } ${
              isActive
                ? isIndicatorActive
                  ? 'sliding-pill-tab-active'
                  : 'macos-accent-bg shadow-xs'
                : 'macos-text-secondary macos-row-hover'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

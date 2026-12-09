import React from 'react';
import { GripHorizontal } from 'lucide-react';
import { WidgetId } from '../state/types';
import { useApp } from '../state/AppContext';
import { WeatherWidget } from './WeatherWidget';
import { CalculatorWidget } from './CalculatorWidget';
import { NotesWidget } from './NotesWidget';
import { CurrencyWidget } from './CurrencyWidget';
import { DesktopDraggable } from '../components/layout/DesktopDraggable';

export interface WidgetRegistryEntry {
  id: WidgetId;
  Component: React.FC;
  selfDraggable?: boolean;
  estimatedWidth: number;
  estimatedHeight: number;
}

/**
 * Clean declarative WidgetRegistry where all 4 widgets are freely draggable across the desktop
 * via `DesktopDraggable` + the anti-overlap collision engine + unified macOS close button.
 */
export const WIDGET_REGISTRY: ReadonlyArray<WidgetRegistryEntry> = [
  {
    id: 'weather',
    Component: WeatherWidget,
    selfDraggable: true,
    estimatedWidth: 328,
    estimatedHeight: 186,
  },
  {
    id: 'calculator',
    Component: CalculatorWidget,
    estimatedWidth: 288,
    estimatedHeight: 284,
  },
  {
    id: 'notes',
    Component: NotesWidget,
    estimatedWidth: 304,
    estimatedHeight: 244,
  },
  {
    id: 'currency',
    Component: CurrencyWidget,
    estimatedWidth: 296,
    estimatedHeight: 230,
  },
];

export const ActiveWidgetsLayer: React.FC = () => {
  const { state, toggleWidget } = useApp();
  const { enabled, opacity } = state.widgets;

  const activeEntries = WIDGET_REGISTRY.filter((entry) => enabled[entry.id]);

  // CRITICAL FIRST-SCREEN RULE: If no widgets are enabled, render nothing at all.
  if (activeEntries.length === 0) {
    return null;
  }

  return (
    <section aria-label="Desktop Widgets" data-testid="active-widgets-layer">
      {activeEntries.map(
        ({ id, Component, selfDraggable, estimatedWidth, estimatedHeight }) => {
          if (selfDraggable) {
            return <Component key={id} />;
          }

          return (
            <DesktopDraggable
              key={id}
              id={id}
              testId={`widget-card-${id}`}
              estimatedWidth={estimatedWidth}
              estimatedHeight={estimatedHeight}
              onClose={() => toggleWidget(id, false)}
              closeButtonPositionClass="top-3.5 right-3.5"
              style={
                {
                  '--glass-opacity': String(opacity),
                } as React.CSSProperties
              }
              className="macos-glass rounded-3xl w-[284px] sm:w-[296px] min-h-[218px]"
            >
              {/* Subtle top-center drag grip indicator on hover */}
              <div
                data-drag-handle="true"
                aria-hidden="true"
                className="absolute top-1.5 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-60 transition-opacity pointer-events-auto cursor-grab active:cursor-grabbing"
              >
                <GripHorizontal className="w-3.5 h-3.5" />
              </div>
              <Component />
            </DesktopDraggable>
          );
        }
      )}
    </section>
  );
};

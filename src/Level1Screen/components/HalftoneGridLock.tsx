import { useState } from 'react';
import { LEVEL1_GRID_SIZE, pointKey } from '../gameOfLife';

export interface HalftoneGridLockProps {
  activeCells: ReadonlySet<string>;
  seedCells: ReadonlySet<string>;
  showSeedGhost: boolean;
  isSolved: boolean;
  hasError: boolean;
  onToggleCell: (x: number, y: number, forceState?: boolean) => void;
}

/**
 * Interactive 16x16 circular halftone dot-matrix lock grid.
 * Supports single click and click-drag painting/erasing with live axis crosshairs.
 */
export function HalftoneGridLock({
  activeCells,
  seedCells,
  showSeedGhost,
  isSolved,
  hasError,
  onToggleCell,
}: HalftoneGridLockProps) {
  const [hovered, setHovered] = useState<{ x: number; y: number } | null>(null);
  const [dragMode, setDragMode] = useState<boolean | null>(null);

  const indices = Array.from({ length: LEVEL1_GRID_SIZE }, (_, i) => i);

  const handlePointerUp = () => {
    setDragMode(null);
  };

  return (
    <div
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onPointerLeave={() => {
        setDragMode(null);
        setHovered(null);
      }}
      className="select-none"
    >
      {/* Top X-Axis Indices */}
      <div className="mb-1.5 grid grid-cols-[24px_1fr] items-center gap-2">
        <span />
        <div
          className="grid gap-1"
          style={{ gridTemplateColumns: `repeat(${LEVEL1_GRID_SIZE}, minmax(0, 1fr))` }}
        >
          {indices.map((x) => (
            <span
              key={`x-${x}`}
              className={`cq-mono-slashed text-center text-[9px] transition-colors duration-150 ${
                hovered?.x === x
                  ? 'font-semibold text-[var(--cq-ink-pure)]'
                  : 'text-[var(--cq-ink-faint)]'
              }`}
            >
              {x.toString().padStart(2, '0')}
            </span>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-[24px_1fr] items-center gap-2">
        {/* Left Y-Axis Indices */}
        <div
          className="grid h-full gap-1"
          style={{ gridTemplateRows: `repeat(${LEVEL1_GRID_SIZE}, minmax(0, 1fr))` }}
        >
          {indices.map((y) => (
            <span
              key={`y-${y}`}
              className={`cq-mono-slashed flex items-center justify-end pr-1 text-[9px] transition-colors duration-150 ${
                hovered?.y === y
                  ? 'font-semibold text-[var(--cq-ink-pure)]'
                  : 'text-[var(--cq-ink-faint)]'
              }`}
            >
              {y.toString().padStart(2, '0')}
            </span>
          ))}
        </div>

        {/* 16x16 Halftone Cell Matrix */}
        <div
          role="grid"
          aria-label="16 by 16 pattern grid"
          className={`relative aspect-square w-full border bg-black p-2 transition-colors duration-300 sm:p-2.5 ${
            isSolved
              ? 'border-[var(--cq-ink-pure)] shadow-[0_0_40px_rgba(255,255,255,0.1)]'
              : hasError
                ? 'border-[var(--cq-signal-alert)]'
                : 'border-[var(--cq-border-mid)]'
          }`}
        >
          {/* Corner Crosshairs */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-[1px] -left-[1px] h-2.5 w-2.5 border-t border-l border-[var(--cq-ink-pure)]"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-[1px] -right-[1px] h-2.5 w-2.5 border-t border-r border-[var(--cq-ink-pure)]"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-[1px] -left-[1px] h-2.5 w-2.5 border-b border-l border-[var(--cq-ink-pure)]"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -right-[1px] -bottom-[1px] h-2.5 w-2.5 border-r border-b border-[var(--cq-ink-pure)]"
          />

          <div
            className="grid h-full w-full gap-[3px]"
            style={{
              gridTemplateColumns: `repeat(${LEVEL1_GRID_SIZE}, minmax(0, 1fr))`,
              gridTemplateRows: `repeat(${LEVEL1_GRID_SIZE}, minmax(0, 1fr))`,
            }}
          >
            {indices.map((y) =>
              indices.map((x) => {
                const key = pointKey(x, y);
                const isAlive = activeCells.has(key);
                const isSeed = seedCells.has(key);
                const isCrosshair = hovered?.x === x || hovered?.y === y;
                const isExactHover = hovered?.x === x && hovered?.y === y;

                return (
                  <button
                    key={key}
                    type="button"
                    disabled={isSolved}
                    aria-label={`Cell ${x}, ${y}`}
                    aria-pressed={isAlive}
                    onPointerDown={(e) => {
                      if (isSolved) return;
                      e.preventDefault();
                      const nextState = !isAlive;
                      setDragMode(nextState);
                      onToggleCell(x, y, nextState);
                    }}
                    onPointerEnter={() => {
                      setHovered({ x, y });
                      if (!isSolved && dragMode !== null) {
                        onToggleCell(x, y, dragMode);
                      }
                    }}
                    className={`group relative flex cursor-pointer items-center justify-center rounded-[1px] transition-colors duration-150 focus-visible:outline focus-visible:outline-1 focus-visible:outline-[var(--cq-ink-pure)] disabled:cursor-default ${
                      isExactHover
                        ? 'bg-[rgba(244,244,242,0.1)]'
                        : isCrosshair
                          ? 'bg-[rgba(244,244,242,0.03)]'
                          : 'bg-transparent'
                    }`}
                  >
                    {/* Faint t=0 seed reference ring */}
                    {showSeedGhost && isSeed && !isAlive && (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute h-[58%] w-[58%] rounded-full border border-dashed border-[var(--cq-ink-muted)] opacity-55"
                      />
                    )}

                    {/* Halftone Dot */}
                    <span
                      aria-hidden="true"
                      className={`rounded-full transition-all duration-200 ${
                        isAlive
                          ? isSolved
                            ? 'h-[78%] w-[78%] scale-100 bg-[var(--cq-ink-pure)] shadow-[0_0_10px_rgba(244,244,242,0.55)]'
                            : 'h-[74%] w-[74%] scale-100 bg-[var(--cq-ink-pure)]'
                          : 'h-[22%] w-[22%] scale-100 bg-[var(--cq-ink-faint)] opacity-45 group-hover:h-[42%] group-hover:w-[42%] group-hover:bg-[var(--cq-ink-mid)] group-hover:opacity-80'
                      }`}
                    />
                  </button>
                );
              }),
            )}
          </div>
        </div>
      </div>

      {/* Live Cursor Coordinate Telemetry */}
      <div className="mt-2 flex items-center justify-between pl-8">
        <span className="cq-mono-slashed text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-muted)] uppercase">
          {hovered
            ? `POS (${hovered.x.toString().padStart(2, '0')}, ${hovered.y.toString().padStart(2, '0')})`
            : 'GRID 16×16'}
        </span>
        <span className="cq-mono-slashed text-[length:var(--cq-text-micro)] tracking-[var(--cq-tracking-mono)] text-[var(--cq-ink-muted)] uppercase">
          ACTIVE: {activeCells.size.toString().padStart(2, '0')}
        </span>
      </div>
    </div>
  );
}

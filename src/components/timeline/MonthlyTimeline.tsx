import type { ReactNode } from "react";
import "./MonthlyTimeline.css";

export interface MonthlyTimelineRow {
  id: string;
  code?: string;
  title: string;
  start: Date;
  end: Date;
  status: string;
  statusColor: string;
}

interface Props<T extends MonthlyTimelineRow> {
  rows: T[];
  monthStart: Date;
  monthEnd: Date;
  emptyMessage: string;
  onSelect: (row: T) => void;
  renderStatus?: (row: T) => ReactNode;
}

const DAY_WIDTH = 38;
const ROW_HEIGHT = 42;

const daysBetween = (from: Date, to: Date) =>
  Math.round((to.getTime() - from.getTime()) / 86_400_000);

export const MonthlyTimeline = <T extends MonthlyTimelineRow>({
  rows,
  monthStart,
  monthEnd,
  emptyMessage,
  onSelect,
  renderStatus,
}: Props<T>) => {
  const dayCount = daysBetween(monthStart, monthEnd);
  const monthLabel = new Intl.DateTimeFormat("es-GT", {
    month: "long",
    year: "numeric",
  }).format(monthStart);

  return (
    <div className="monthly-timeline" style={{ "--timeline-days": dayCount } as React.CSSProperties}>
      <div className="monthly-timeline__scroll" role="region" aria-label="Línea de tiempo mensual" tabIndex={0}>
        <div className="monthly-timeline__grid">
          <div className="monthly-timeline__header monthly-timeline__cell-id">ID</div>
          <div className="monthly-timeline__header monthly-timeline__cell-title">Actividad</div>
          <div className="monthly-timeline__header monthly-timeline__cell-status">Estado</div>
          <div className="monthly-timeline__calendar-header">
            <div className="monthly-timeline__month">{monthLabel}</div>
            <div className="monthly-timeline__days">
              {Array.from({ length: dayCount }, (_, index) => (
                <span key={index}>{index + 1}</span>
              ))}
            </div>
          </div>

          {rows.map((row) => {
            const startDay = Math.max(0, daysBetween(monthStart, row.start));
            const endDay = Math.min(dayCount, daysBetween(monthStart, row.end));
            const duration = Math.max(1, endDay - startDay);
            const rowCode = row.code ?? row.id;

            return (
              <div className="monthly-timeline__row" key={row.id} style={{ "--timeline-row-height": `${ROW_HEIGHT}px` } as React.CSSProperties}>
                <button type="button" className="monthly-timeline__cell-id" title={rowCode} onClick={() => onSelect(row)}>{rowCode}</button>
                <button type="button" className="monthly-timeline__cell-title" title={row.title} onClick={() => onSelect(row)}>{row.title}</button>
                <div className="monthly-timeline__cell-status">
                  {renderStatus ? renderStatus(row) : <span className="monthly-timeline__status"><span style={{ backgroundColor: row.statusColor }} />{row.status}</span>}
                </div>
                <div className="monthly-timeline__calendar-row">
                  <button
                    type="button"
                    className="monthly-timeline__bar"
                    style={{
                      backgroundColor: row.statusColor,
                      left: startDay * DAY_WIDTH,
                      width: duration * DAY_WIDTH,
                    }}
                    title={`${row.title} · ${row.status}`}
                    onClick={() => onSelect(row)}
                  >
                    <span>{row.title}</span>
                  </button>
                </div>
              </div>
            );
          })}

          {rows.length === 0 && (
            <div className="monthly-timeline__empty">{emptyMessage}</div>
          )}
        </div>
      </div>
    </div>
  );
};

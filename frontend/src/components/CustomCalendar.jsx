import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const SHORT_MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

function toYMD(year, month1, day) {
  return `${year}-${String(month1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export default function CustomCalendar({
  selectedMonth,
  selectedYear,
  selectedDate,
  onSelectDate,
  onSelectMonthYear,
}) {
  const [viewYear, setViewYear] = useState(selectedYear);
  const [viewMonth, setViewMonth] = useState(selectedMonth); // 1-12
  const [showMonthGrid, setShowMonthGrid] = useState(false);

  useEffect(() => {
    setViewYear(selectedYear);
    setViewMonth(selectedMonth);
  }, [selectedYear, selectedMonth]);

  const today = useMemo(() => {
    const now = new Date();
    return toYMD(now.getFullYear(), now.getMonth() + 1, now.getDate());
  }, []);

  const daysGrid = useMemo(() => {
    const firstDayOfWeek = new Date(viewYear, viewMonth - 1, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth, 0).getDate();
    const prevMonthYear = viewMonth === 1 ? viewYear - 1 : viewYear;
    const prevMonth = viewMonth === 1 ? 12 : viewMonth - 1;
    const daysInPrevMonth = new Date(prevMonthYear, prevMonth, 0).getDate();

    const nextMonthYear = viewMonth === 12 ? viewYear + 1 : viewYear;
    const nextMonth = viewMonth === 12 ? 1 : viewMonth + 1;

    const cells = [];

    // Leading days from previous month
    for (let i = firstDayOfWeek - 1; i >= 0; i -= 1) {
      const dayNum = daysInPrevMonth - i;
      cells.push({
        day: dayNum,
        month: prevMonth,
        year: prevMonthYear,
        dateStr: toYMD(prevMonthYear, prevMonth, dayNum),
        isOutside: true,
      });
    }

    // Current month days
    for (let d = 1; d <= daysInMonth; d += 1) {
      cells.push({
        day: d,
        month: viewMonth,
        year: viewYear,
        dateStr: toYMD(viewYear, viewMonth, d),
        isOutside: false,
      });
    }

    // Trailing days to keep consistent 6 rows (42 cells)
    let nextDay = 1;
    while (cells.length < 42) {
      cells.push({
        day: nextDay,
        month: nextMonth,
        year: nextMonthYear,
        dateStr: toYMD(nextMonthYear, nextMonth, nextDay),
        isOutside: true,
      });
      nextDay += 1;
    }

    return cells;
  }, [viewYear, viewMonth]);

  const viewMonthLabel = useMemo(() => {
    const d = new Date(viewYear, viewMonth - 1, 1);
    return d.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  }, [viewYear, viewMonth]);

  const handlePrev = () => {
    if (showMonthGrid) {
      setViewYear((y) => y - 1);
      return;
    }
    if (viewMonth === 1) {
      setViewMonth(12);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNext = () => {
    if (showMonthGrid) {
      setViewYear((y) => y + 1);
      return;
    }
    if (viewMonth === 12) {
      setViewMonth(1);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  return (
    <div className="custom-calendar" role="dialog" aria-label="Choose date or month">
      <div className="cal-header">
        <button
          type="button"
          className="cal-nav-btn"
          aria-label={showMonthGrid ? "Previous year" : "Previous month"}
          onClick={handlePrev}
        >
          <ChevronLeft aria-hidden="true" />
        </button>

        <button
          type="button"
          className="cal-title-btn"
          title={showMonthGrid ? "Back to calendar days" : "Switch month or year"}
          onClick={() => setShowMonthGrid((prev) => !prev)}
        >
          {showMonthGrid ? String(viewYear) : viewMonthLabel}
        </button>

        <button
          type="button"
          className="cal-nav-btn"
          aria-label={showMonthGrid ? "Next year" : "Next month"}
          onClick={handleNext}
        >
          <ChevronRight aria-hidden="true" />
        </button>
      </div>

      {showMonthGrid ? (
        <div className="cal-months-grid">
          {SHORT_MONTHS.map((mName, idx) => {
            const mNum = idx + 1;
            const isActiveMonth =
              mNum === selectedMonth && viewYear === selectedYear && !selectedDate;
            return (
              <button
                key={mName}
                type="button"
                className={`cal-month-btn${isActiveMonth ? " is-active" : ""}`}
                onClick={() => {
                  setViewMonth(mNum);
                  setShowMonthGrid(false);
                }}
              >
                {mName}
              </button>
            );
          })}
        </div>
      ) : (
        <>
          <div className="cal-weekdays" aria-hidden="true">
            {WEEKDAYS.map((dayName) => (
              <span key={dayName} className="cal-weekday">
                {dayName}
              </span>
            ))}
          </div>

          <div className="cal-grid" role="grid">
            {daysGrid.map((cell) => {
              const isToday = cell.dateStr === today;
              const isSelected = cell.dateStr === selectedDate;
              return (
                <button
                  key={cell.dateStr}
                  type="button"
                  className={`cal-day-btn${cell.isOutside ? " is-outside" : ""}${
                    isToday ? " is-today" : ""
                  }${isSelected ? " is-selected" : ""}`}
                  aria-label={cell.dateStr}
                  aria-pressed={isSelected}
                  onClick={() => onSelectDate(cell.dateStr)}
                >
                  {cell.day}
                </button>
              );
            })}
          </div>
        </>
      )}

      <div className="cal-footer">
        <button
          type="button"
          className={`cal-footer-btn${!selectedDate ? " is-active" : ""}`}
          onClick={() => onSelectMonthYear(viewMonth, viewYear)}
        >
          Full Month ({SHORT_MONTHS[viewMonth - 1]} {viewYear})
        </button>
        <button
          type="button"
          className="cal-footer-btn cal-today-btn"
          onClick={() => onSelectDate(today)}
        >
          Today
        </button>
      </div>
    </div>
  );
}

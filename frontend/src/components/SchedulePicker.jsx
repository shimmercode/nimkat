'use client';
import { useEffect, useMemo, useState, useRef, useCallback } from 'react';
import { api } from '../api.js';
import { faNum } from '../utils/fa.js';
import { persianMonthGrid, toPersianDateParts, PERSIAN_WEEKDAYS_SHORT } from '../utils/persian-calendar.js';

export const sessionTime = (value) =>
  new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
    timeZone: 'Asia/Tehran',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(value);

/* تقویم واقعی رزرو (مأموریت نهایی/بند ۴): ماه جلالی تعاملی به وقت تهران —
   روزها فقط با «برنامهٔ واقعی استاد» فعال‌اند (occurrences از API)، روزهای گذشته و
   روزهای بدون جلسه غیرفعال‌اند؛ با انتخاب روز، ساعت‌های آزاد همان روز نمایش و
   انتخاب می‌شود. هیچ دادهٔ نمایشی: خالی = پیام صادقانهٔ «برنامه ثبت نشده». */
const TEHRAN_DAY_KEY = (ts) => toPersianDateParts(ts).dateKey;

export default function SchedulePicker({
  classId,
  count,
  selected,
  onChange,
  onOccurrencesChange,
}) {
  const [rows, setRows] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [monthOffset, setMonthOffset] = useState(0);
  const [openDay, setOpenDay] = useState(''); // dateKey روز باز
  const requestSeqRef = useRef(0);
  const autoInitClassRef = useRef(null);
  const onChangeRef = useRef(onChange);
  const onOccurrencesChangeRef = useRef(onOccurrencesChange);
  onChangeRef.current = onChange;
  onOccurrencesChangeRef.current = onOccurrencesChange;

  const load = useCallback(() => {
    const seq = ++requestSeqRef.current;
    setLoading(true);
    setError('');
    onOccurrencesChangeRef.current?.([], true);
    api(`/classes/${classId}/schedule`)
      .then((r) => {
        if (seq === requestSeqRef.current) {
          const list = Array.isArray(r.occurrences) ? r.occurrences : [];
          setRows(list);
          onOccurrencesChangeRef.current?.(list, false);
        }
      })
      .catch((e) => {
        if (seq === requestSeqRef.current) {
          setError(e.message);
          onOccurrencesChangeRef.current?.([], false);
        }
      })
      .finally(() => {
        if (seq === requestSeqRef.current) {
          setLoading(false);
        }
      });
  }, [classId]);

  useEffect(() => {
    load();
    return () => {
      requestSeqRef.current += 1;
    };
  }, [load]);

  const byDay = useMemo(() => {
    const m = new Map();
    for (const row of rows) {
      const key = TEHRAN_DAY_KEY(row.starts_at);
      if (!m.has(key)) m.set(key, []);
      m.get(key).push(row);
    }
    for (const list of m.values()) list.sort((a, b) => a.starts_at - b.starts_at);
    return m;
  }, [rows]);

  const nowMs = Date.now();
  const grid = useMemo(() => persianMonthGrid(monthOffset, nowMs), [monthOffset, nowMs]);
  const monthHasBookable = useMemo(
    () => grid.days.some((d) => (byDay.get(d.dateKey) || []).some((r) => r.starts_at > nowMs)),
    [grid, byDay, nowMs]
  );
  /* نخستین ماه با روز قابل رزرو، ماه پیش‌فرض است */
  useEffect(() => {
    if (loading || !rows.length) return;
    if (monthHasBookable) return;
    for (let off = 0; off <= 6; off++) {
      const g = persianMonthGrid(off, nowMs);
      const has = g.days.some((d) => (byDay.get(d.dateKey) || []).some((r) => r.starts_at > nowMs));
      if (has) { setMonthOffset(off); return; }
    }
  }, [loading, rows, monthHasBookable, byDay, nowMs]);

  // Keep selected occurrences synced when rows load or when count changes
  useEffect(() => {
    if (loading) return;
    if (!rows.length) {
      if (selected.length > 0) onChangeRef.current?.([]);
      return;
    }
    const validIds = new Set(rows.map((r) => r.id));
    const filtered = selected.filter((id) => validIds.has(id));
    const targetCount = Math.min(Math.max(1, count || 1), rows.length);
    if (filtered.length === 0 && autoInitClassRef.current !== classId) {
      autoInitClassRef.current = classId;
      const first = rows.find((r) => r.starts_at > nowMs) || rows[0];
      const firstKey = TEHRAN_DAY_KEY(first.starts_at);
      setOpenDay(firstKey);
      onChangeRef.current?.(rows.slice(0, targetCount).map((r) => r.id));
    } else if (filtered.length > targetCount) {
      onChangeRef.current?.(filtered.slice(0, targetCount));
    } else if (filtered.length !== selected.length) {
      onChangeRef.current?.(filtered);
    }
  }, [rows, count, loading, selected, classId, nowMs]);

  const handleToggle = (rowId, checked) => {
    if (count === 1) {
      onChange(checked ? [rowId] : []);
      return;
    }
    if (checked) {
      if (selected.includes(rowId)) return;
      if (selected.length >= count) {
        // Replace oldest selected item so user can smoothly change selection without getting blocked
        onChange([...selected.slice(1), rowId]);
      } else {
        onChange([...selected, rowId]);
      }
    } else {
      onChange(selected.filter((id) => id !== rowId));
    }
  };

  const selectedRows = useMemo(
    () => selected.map((id) => rows.find((r) => r.id === id)).filter(Boolean).sort((a, b) => a.starts_at - b.starts_at),
    [selected, rows]
  );

  const canGoPrev = monthOffset > 0;
  const canGoNext = useMemo(() => {
    for (let off = monthOffset + 1; off <= monthOffset + 6; off++) {
      const g = persianMonthGrid(off, nowMs);
      if (g.days.some((d) => (byDay.get(d.dateKey) || []).some((r) => r.starts_at > nowMs))) return true;
    }
    return false;
  }, [monthOffset, byDay, nowMs]);

  const openDayRows = openDay ? (byDay.get(openDay) || []).filter((r) => r.starts_at > nowMs) : [];

  return (
    <fieldset className="schedule-picker">
      <legend>انتخاب زمان جلسات از تقویم استاد</legend>
      {error ? (
        <div role="alert" className="nk-ds-alert nk-ds-alert--error">
          <div className="nk-ds-alert__body">
            <div className="nk-ds-alert__text">{error}</div>
          </div>
        </div>
      ) : loading && !rows.length ? (
        <div role="status" aria-busy="true" className="nk-ds-loading">
          <p className="nk-ds-loading__label" style={{ margin: 0 }}>در حال دریافت برنامه…</p>
          <div className="nk-ds-loading__rows" aria-hidden="true">
            <div className="nk-skeleton-line" style={{ height: 42, width: '100%' }} />
            <div className="nk-skeleton-line" style={{ height: 42, width: '85%' }} />
          </div>
        </div>
      ) : !rows.length ? (
        <div role="status" className="nk-ds-empty" style={{ padding: '18px 14px' }}>
          <p className="t-small" style={{ margin: 0 }}>
            زمان قابل رزروی ثبت نشده است؛ تا تأیید مدرس و انتشار برنامه، رزرو نهایی ممکن نیست.
          </p>
        </div>
      ) : (
        <>
          <div className="nk-cal__bar">
            <button
              type="button"
              className="nk-cal__nav"
              aria-label="ماه قبل"
              disabled={!canGoPrev}
              onClick={() => { setMonthOffset((m) => Math.max(0, m - 1)); setOpenDay(''); }}
            >
              ›
            </button>
            <b className="nk-cal__month num">{faNum(`${grid.monthName} ${grid.year}`)}</b>
            <button
              type="button"
              className="nk-cal__nav"
              aria-label="ماه بعد"
              disabled={!canGoNext}
              onClick={() => { setMonthOffset((m) => m + 1); setOpenDay(''); }}
            >
              ‹
            </button>
            <span className="nk-cal__hint t-small">روزهای دارای جلسهٔ آزاد روشن‌اند؛ به وقت تهران</span>
          </div>

          <div className="nk-cal" role="grid" aria-label={`تقویم ${grid.monthName} ${grid.year}`}>
            <div className="nk-cal__week" role="row">
              {PERSIAN_WEEKDAYS_SHORT.map((w) => (
                <span key={w} role="columnheader" className="nk-cal__wd">{w}</span>
              ))}
            </div>
            <div className="nk-cal__grid" role="row">
              {Array.from({ length: grid.startWeekday }).map((_, i) => (
                <span key={`pad-${i}`} className="nk-cal__cell nk-cal__cell--pad" aria-hidden="true" />
              ))}
              {grid.days.map((d) => {
                const dayRows = (byDay.get(d.dateKey) || []).filter((r) => r.starts_at > nowMs);
                const bookable = dayRows.length > 0;
                const isSelectedDay = selectedRows.some((r) => TEHRAN_DAY_KEY(r.starts_at) === d.dateKey);
                const isOpen = openDay === d.dateKey;
                return (
                  <button
                    key={d.dateKey}
                    type="button"
                    role="gridcell"
                    className={[
                      'nk-cal__cell nk-cal__day',
                      bookable ? 'is-bookable' : 'is-off',
                      isOpen ? 'is-open' : '',
                      isSelectedDay ? 'is-selected' : '',
                      d.isToday ? 'is-today' : '',
                    ].filter(Boolean).join(' ')}
                    aria-pressed={isOpen}
                    aria-label={`${d.day} ${d.monthName}${bookable ? `، ${faNum(dayRows.length)} جلسهٔ آزاد` : '، بدون جلسهٔ آزاد'}`}
                    disabled={!bookable}
                    onClick={() => bookable && setOpenDay(isOpen ? '' : d.dateKey)}
                  >
                    <span className="num">{faNum(d.day)}</span>
                    {bookable && <i className="nk-cal__dot" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
          </div>

          {openDay && (
            <div className="nk-cal__slots" role="group" aria-label="ساعت‌های آزاد روز انتخاب‌شده">
              <b className="nk-cal__slots-title">ساعت‌های آزاد</b>
              {openDayRows.length === 0 ? (
                <p className="t-small" style={{ margin: '4px 0' }}>همهٔ جلسات این روز رزرو شده‌اند.</p>
              ) : (
                <div className="nk-cal__slot-chips">
                  {openDayRows.map((row) => {
                    const isChecked = selected.includes(row.id);
                    const time = new Intl.DateTimeFormat('fa-IR', { timeZone: 'Asia/Tehran', hour: '2-digit', minute: '2-digit' }).format(row.starts_at);
                    const end = new Intl.DateTimeFormat('fa-IR', { timeZone: 'Asia/Tehran', hour: '2-digit', minute: '2-digit' }).format(row.ends_at);
                    const durationMin = Math.max(15, Math.round((row.ends_at - row.starts_at) / 60000));
                    return (
                      <button
                        key={row.id}
                        type="button"
                        className={`opt-chip nk-cal__slot ${isChecked ? 'is-on' : ''}`}
                        aria-pressed={isChecked}
                        onClick={() => handleToggle(row.id, !isChecked)}
                      >
                        <span className="num">{time}</span>
                        <small className="num">تا {end} ({faNum(durationMin)} دقیقه)</small>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
            <p className="t-small num" style={{ margin: 0 }}>
              {faNum(selected.length)} از {faNum(Math.min(count, rows.length))} جلسه انتخاب شده · به وقت تهران
            </p>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {count > 1 && selected.length < Math.min(count, rows.length) && (
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => onChange(rows.slice(0, Math.min(count, rows.length)).map((r) => r.id))}
                >
                  انتخاب خودکار {faNum(Math.min(count, rows.length))} جلسهٔ اول
                </button>
              )}
              {selected.length > 0 && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => onChange([])}
                >
                  پاک کردن انتخاب
                </button>
              )}
              <button className="btn btn-ghost btn-sm" type="button" onClick={load}>
                تازه‌سازی برنامه
              </button>
            </div>
          </div>

          {selectedRows.length > 0 && (
            <ul className="nk-cal__picked num" aria-label="زمان‌های انتخاب‌شده">
              {selectedRows.map((r) => (
                <li key={r.id}>
                  <IconCheckInline /> {sessionTime(r.starts_at)}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </fieldset>
  );
}

function IconCheckInline() {
  return (
    <svg viewBox="0 0 20 20" width="14" height="14" aria-hidden="true" focusable="false" style={{ verticalAlign: '-2px', color: 'var(--primary)' }}>
      <path d="M4 10.5 8.2 14.7 16 6.9" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

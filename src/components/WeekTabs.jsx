// 이번 주 월~일 날짜 탭 (내 유치원 > 사진 · 그림일기에서 함께 사용)
// marks: { '2026-12-28': '3장' } 처럼 날짜 아래에 보여줄 글자. 글자가 없는 날은 회색으로 보입니다.
import React from 'react';
import { thisWeekDays, todayString } from '../lib/photoApi';

export default function WeekTabs({ title, marks, selectedDate, onSelect, disabled = false }) {
  return (
    <div className="space-y-1.5">
      <div className="text-[13px] text-gray-500">{title}</div>
      <div className="grid grid-cols-7 gap-1">
        {thisWeekDays().map((day) => {
          const mark = marks[day.date];
          const isFuture = day.date > todayString();
          return (
            <button
              key={day.date}
              onClick={() => onSelect(day.date)}
              disabled={isFuture || disabled}
              aria-pressed={day.date === selectedDate}
              className={`py-1 rounded-lg text-[13px] font-bold border whitespace-nowrap ${
                day.date === selectedDate
                  ? 'bg-amber-500 text-white border-amber-500'
                  : isFuture
                  ? 'bg-gray-50 text-gray-300 border-gray-100 cursor-not-allowed'
                  : mark
                  ? 'bg-white text-amber-800 border-amber-200'
                  : 'bg-white text-gray-400 border-gray-200'
              }`}
            >
              <span className="block">{day.label}</span>
              <span className="block h-4 text-[11px] leading-4">{mark}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

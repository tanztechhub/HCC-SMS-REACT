import { useState } from 'react';
import { MAX_QUESTION_SECONDS, MIN_QUESTION_SECONDS } from '../utils/examTiming';

const UNITS = { seconds: 1, minutes: 60 };

// A time limit typed as a number of seconds or minutes. value and onChange are in seconds
// (null while the box is empty).
export default function DurationInput({ value, onChange, className = '', inputClassName = '' }) {
  const initialUnit = value && value >= 60 && value % 60 === 0 ? 'minutes' : 'seconds';
  const [unit, setUnit] = useState(initialUnit);
  const [text, setText] = useState(value ? String(value / UNITS[initialUnit]) : '');

  const emit = (nextText, nextUnit) => {
    const amount = Number(nextText);
    onChange(nextText === '' || !Number.isFinite(amount) ? null : Math.round(amount * UNITS[nextUnit]));
  };

  const outOfRange = value !== null && value !== undefined && value !== '' &&
    (value < MIN_QUESTION_SECONDS || value > MAX_QUESTION_SECONDS);

  return (
    <div className={className}>
      <div className="flex gap-2">
        <input
          type="number"
          min="0"
          step="any"
          value={text}
          onChange={(e) => { setText(e.target.value); emit(e.target.value, unit); }}
          placeholder={unit === 'minutes' ? 'e.g. 10' : 'e.g. 90'}
          className={`w-24 px-2 py-1.5 border-2 rounded outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent ${outOfRange ? 'border-red-400' : 'border-gray-300'} ${inputClassName}`}
        />
        <select
          value={unit}
          onChange={(e) => { setUnit(e.target.value); emit(text, e.target.value); }}
          className="px-2 py-1.5 border-2 border-gray-300 rounded outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent"
        >
          <option value="seconds">seconds</option>
          <option value="minutes">minutes</option>
        </select>
      </div>
      {outOfRange && <p className="text-xs text-red-600 mt-1">Use 10 seconds to 60 minutes.</p>}
    </div>
  );
}

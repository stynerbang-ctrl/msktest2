import React from 'react';

export const BREEDS = ['골든리트리버', '말티즈', '푸들', '비숑 프리제', '시바이누', '포메라니안', '기타'];
export const newDog = () => ({ name: '', breed: BREEDS[0] });

// 반려견 이름·견종 입력칸 (회원가입, 회원정보 수정에서 함께 사용)
export default function DogFields({ dogs, onChange }) {
  const update = (index, key, value) =>
    onChange(dogs.map((d, i) => (i === index ? { ...d, [key]: value } : d)));

  return (
    <div className="space-y-2">
      <div className="text-[14px] font-extrabold text-amber-900">반려견 정보</div>
      {dogs.map((dog, index) => (
        <div key={dog.id ? `dog-${dog.id}` : index} className="flex gap-2 items-center">
          <input
            type="text"
            value={dog.name}
            onChange={(e) => update(index, 'name', e.target.value)}
            placeholder={`반려견 이름 ${index + 1}`}
            maxLength={50}
            className="flex-1 min-w-0 px-3 py-2.5 rounded-xl border border-gray-200 text-xs"
            required
          />
          <select
            value={dog.breed}
            onChange={(e) => update(index, 'breed', e.target.value)}
            aria-label={`반려견 ${index + 1} 견종`}
            className="flex-[1.35] min-w-0 px-1.5 py-2.5 rounded-xl border border-gray-200 text-xs bg-white"
          >
            {(BREEDS.includes(dog.breed) ? BREEDS : [dog.breed, ...BREEDS]).map((b) => (
              <option key={b} value={b}>{b}</option>
            ))}
          </select>
          {dogs.length > 1 && (
            <button
              type="button"
              onClick={() => onChange(dogs.filter((_, i) => i !== index))}
              className="px-2 py-2 text-xs text-gray-400"
              title="삭제"
            >
              ✕
            </button>
          )}
        </div>
      ))}
      {dogs.length < 10 && (
        <button
          type="button"
          onClick={() => onChange([...dogs, newDog()])}
          className="w-full py-2 rounded-xl border border-dashed border-amber-300 text-amber-700 text-xs font-bold"
        >
          + 반려견 추가
        </button>
      )}
    </div>
  );
}

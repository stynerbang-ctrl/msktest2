// 선생님: 강아지 얼굴 등록 (AI가 사진을 분류할 때 비교할 기준)
import React, { useRef, useState } from 'react';
import Icon from './Icon';
import { resetDogProfile, uploadDogProfile } from '../lib/photoApi';

export default function DogProfileModal({ dogs, onChanged, onClose, showToast }) {
  const fileRef = useRef(null);
  const [target, setTarget] = useState(null); // 사진을 고르는 중인 반려견
  const [working, setWorking] = useState(null); // 처리 중인 반려견 id
  const [result, setResult] = useState('');

  const pick = (dog) => {
    setTarget(dog);
    fileRef.current?.click();
  };

  const run = async (dog, job) => {
    setWorking(dog.id);
    setResult('');
    try {
      const data = await job();
      setResult(`${dog.name}: ${data.message}`);
      await onChanged();
    } catch (err) {
      setResult(`${dog.name}: ${err.message}`);
      showToast(err.message);
    } finally {
      setWorking(null);
    }
  };

  const handleFiles = (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length > 0 && target) run(target, () => uploadDogProfile(target.id, files));
  };

  const handleReset = (dog) => {
    if (window.confirm(`${dog.name}의 얼굴 정보를 모두 지울까요?`)) run(dog, () => resetDogProfile(dog.id));
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-[390px] rounded-3xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-extrabold text-gray-900">강아지 얼굴 등록</h3>
          <button onClick={onClose} disabled={Boolean(working)} aria-label="닫기">
            <Icon name="x" className="w-5 h-5 text-gray-500" />
          </button>
        </div>
        <p className="text-[14px] text-gray-600 leading-relaxed bg-amber-50 rounded-xl p-2.5">
          그 강아지 <strong>한 마리만</strong> 나온 사진을 5장 정도 등록해 주세요. 모든 강아지를 등록해야 정확해요.
        </p>
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          onChange={handleFiles}
          className="hidden"
        />
        <div className="space-y-2 max-h-[45vh] overflow-y-auto">
          {dogs.length === 0 && (
            <div className="py-6 text-center text-xs text-gray-400">승인된 반려견이 없습니다.</div>
          )}
          {dogs.map((d) => (
            <div key={d.id} className="flex items-center gap-2 p-3 rounded-2xl border border-amber-100 text-xs">
              <div className="flex-1 min-w-0">
                <div className="font-extrabold text-gray-900 truncate">
                  {d.name} <span className="font-normal text-gray-500">({d.owner_nickname})</span>
                </div>
                <div className={d.face_count > 0 ? 'text-gray-500' : 'text-red-500 font-bold'}>
                  {d.face_count > 0 ? `사진 ${d.face_count}장 등록됨` : '아직 등록 안 됨'}
                </div>
              </div>
              {d.face_count > 0 && (
                <button
                  disabled={Boolean(working)}
                  onClick={() => handleReset(d)}
                  className="px-2.5 py-2 rounded-xl bg-gray-100 text-gray-600 font-bold disabled:opacity-50"
                >
                  지우기
                </button>
              )}
              <button
                disabled={Boolean(working)}
                onClick={() => pick(d)}
                className="px-2.5 py-2 rounded-xl bg-amber-500 text-white font-extrabold disabled:opacity-50"
              >
                {working === d.id ? '처리 중...' : '사진 등록'}
              </button>
            </div>
          ))}
        </div>
        {result && <p role="status" className="text-[14px] text-gray-700">{result}</p>}
      </div>
    </div>
  );
}

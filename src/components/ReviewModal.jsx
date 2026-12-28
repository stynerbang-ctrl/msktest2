import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { fetchReviews, removeReview, saveReview } from '../lib/kindergartenApi';

const MAX_LENGTH = 500;
const MIN_LENGTH = 5;

// 별 표시 (점수만큼 채움)
export function Stars({ value, className = '' }) {
  return (
    <span className={`inline-flex ${className}`} role="img" aria-label={`별점 ${value}점 (5점 만점)`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n} className={n <= Math.round(value) ? 'text-amber-500' : 'text-gray-200'}>
          ★
        </span>
      ))}
    </span>
  );
}

const dateText = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('ko-KR', { year: 'numeric', month: '2-digit', day: '2-digit' }).replace(/\.\s*/g, '.').replace(/\.$/, '');
};

const REASON_TEXT = {
  login: '후기는 이 유치원에 가입이 승인된 보호자만 쓸 수 있어요. 로그인하면 쓸 수 있는지 확인해 드려요.',
  teacher: '선생님 계정은 후기를 쓸 수 없어요.',
  member: '이 유치원에 가입이 승인된 보호자만 후기를 쓸 수 있어요.'
};

// 유치원 이용 후기 창 (목록 + 쓰기)
export default function ReviewModal({ kindergarten, onClose, onChanged, showToast }) {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);
  const [rating, setRating] = useState(0);
  const [content, setContent] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      setData(await fetchReviews(kindergarten.kindergartenId));
    } catch (loadError) {
      setError(loadError.message);
    }
  }, [kindergarten.kindergartenId]);

  useEffect(() => {
    load();
  }, [load]);

  const startWrite = () => {
    setRating(data?.myReview?.rating || 0);
    setContent(data?.myReview?.content || '');
    setEditing(true);
  };

  const submit = async (event) => {
    event.preventDefault();
    if (rating < 1) return showToast?.('별점을 선택해 주세요.');
    if ([...content.trim()].length < MIN_LENGTH) return showToast?.(`후기는 ${MIN_LENGTH}자 이상 써 주세요.`);
    setBusy(true);
    try {
      const result = await saveReview(kindergarten.kindergartenId, rating, content.trim());
      showToast?.(result.message);
      setEditing(false);
      await load();
      onChanged?.();
    } catch (saveError) {
      showToast?.(saveError.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!window.confirm('내 후기를 삭제할까요?')) return;
    setBusy(true);
    try {
      const result = await removeReview(kindergarten.kindergartenId);
      showToast?.(result.message);
      await load();
      onChanged?.();
    } catch (removeError) {
      showToast?.(removeError.message);
    } finally {
      setBusy(false);
    }
  };

  const summary = data?.summary;
  return (
    <div className="fixed inset-0 z-50 !m-0 bg-black/50 flex items-center justify-center p-4">
      <div role="dialog" aria-modal="true" aria-label="유치원 후기" className="bg-white w-full max-w-[390px] max-h-[88vh] overflow-y-auto rounded-3xl p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-sm font-black text-amber-950">{kindergarten.name}</h2>
            <p className="text-[13px] text-gray-500 mt-0.5">멍세권 이용 후기</p>
          </div>
          <button type="button" onClick={onClose} aria-label="닫기" className="px-2 py-1 text-sm text-gray-400">✕</button>
        </div>

        {error && (
          <div className="bg-amber-50 rounded-2xl p-3 text-[14px] text-amber-900">
            {error}
            <button type="button" onClick={load} className="block mt-2 font-extrabold text-amber-700">다시 불러오기</button>
          </div>
        )}
        {!data && !error && <p className="text-center text-sm text-gray-400 py-6">후기를 불러오는 중이에요.</p>}

        {data && (
          <>
            <div className="bg-amber-50 rounded-2xl p-3 flex items-center gap-3">
              {summary.count > 0 ? (
                <>
                  <span className="text-2xl font-black text-amber-600">{summary.average.toFixed(1)}</span>
                  <div>
                    <Stars value={summary.average} className="text-base" />
                    <div className="text-[13px] text-gray-500">후기 {summary.count}개 · 5점 만점</div>
                  </div>
                </>
              ) : (
                <span className="text-[14px] text-amber-900">아직 후기가 없어요.</span>
              )}
            </div>

            {editing ? (
              <form onSubmit={submit} className="space-y-3">
                <div>
                  <div className="text-[14px] font-extrabold text-amber-900 mb-1.5">별점</div>
                  <div className="flex gap-1" role="radiogroup" aria-label="별점 선택">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n}점`} onClick={() => setRating(n)} className={`text-3xl leading-none px-0.5 ${n <= rating ? 'text-amber-500' : 'text-gray-200'}`}>
                        ★
                      </button>
                    ))}
                  </div>
                </div>
                <label className="block space-y-1.5 text-[14px] font-extrabold text-amber-900">
                  후기 내용
                  <textarea value={content} onChange={(e) => setContent(e.target.value.slice(0, MAX_LENGTH))} rows={5} placeholder="유치원을 이용한 경험을 적어 주세요. (5자 이상)" className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-xs font-normal text-gray-900" />
                  <span className="block text-right text-[13px] font-normal text-gray-400">{[...content].length}/{MAX_LENGTH}</span>
                </label>
                <p className="bg-gray-50 rounded-xl p-3 text-[13px] leading-relaxed text-gray-600">
                  후기는 <strong>닉네임과 함께 모두에게 공개</strong>되고, 별점은 추천순에 반영돼요. 언제든지 고치거나 지울 수 있어요. 이름이나 전화번호 같은 개인정보는 적지 마세요.
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" onClick={() => setEditing(false)} className="py-2.5 rounded-xl bg-gray-100 text-xs font-extrabold text-gray-600">취소</button>
                  <button type="submit" disabled={busy} className="py-2.5 rounded-xl bg-amber-500 text-xs font-extrabold text-white disabled:opacity-50">{busy ? '저장 중' : data.myReview ? '수정하기' : '등록하기'}</button>
                </div>
              </form>
            ) : data.canWrite ? (
              data.myReview ? null : (
                <button type="button" onClick={startWrite} className="w-full py-3 rounded-xl bg-amber-500 text-xs font-extrabold text-white">후기 쓰기</button>
              )
            ) : (
              <div className="bg-gray-50 rounded-2xl p-3 text-[14px] text-gray-600">
                {REASON_TEXT[data.reason]}
                {data.reason === 'login' && (
                  <button type="button" onClick={() => navigate('/login')} className="block mt-2 font-extrabold text-amber-700">로그인하러 가기</button>
                )}
              </div>
            )}

            <ul className="space-y-3">
              {data.items.map((item) => (
                <li key={item.id} className={`rounded-2xl p-3 space-y-1.5 ${item.mine ? 'bg-amber-50 border border-amber-200' : 'bg-gray-50'}`}>
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0 truncate text-[14px] font-extrabold text-gray-900">{item.nickname}{item.mine && <span className="ml-1 text-amber-700">(내 후기)</span>}</div>
                    <div className="shrink-0 text-[13px] text-gray-400">{dateText(item.createdAt)}{item.edited ? ' · 수정됨' : ''}</div>
                  </div>
                  <Stars value={item.rating} className="text-sm" />
                  <p className="text-[14px] text-gray-700 whitespace-pre-wrap break-words">{item.content}</p>
                  {item.mine && !editing && (
                    <div className="flex gap-3 pt-1 text-[13px] font-extrabold">
                      <button type="button" onClick={startWrite} className="text-amber-700">수정</button>
                      <button type="button" onClick={remove} disabled={busy} className="text-red-500">삭제</button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}

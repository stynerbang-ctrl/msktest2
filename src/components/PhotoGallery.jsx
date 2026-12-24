// 내 정보 화면(보호자): 우리 아이 갤러리
// 유치원에서 올려 준 내 반려견 사진을 최신순으로 30장씩 이어서 보여 줍니다.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import Icon from './Icon';
import { downloadPhoto, fetchGallery } from '../lib/photoApi';

const WEEK = ['일', '월', '화', '수', '목', '금', '토'];

// '2026-12-24' → '12월 24일 (목)' (올해가 아니면 연도도 표시)
function dateLabel(value) {
  const [y, m, d] = value.split('-').map(Number);
  const day = WEEK[new Date(y, m - 1, d).getDay()];
  const year = y === new Date().getFullYear() ? '' : `${y}년 `;
  return `${year}${m}월 ${d}일 (${day})`;
}

export default function PhotoGallery({ showToast }) {
  const [items, setItems] = useState([]);
  const [dogs, setDogs] = useState([]); // [{ id, name, count }]
  const [dogId, setDogId] = useState(null); // null: 전체
  const [next, setNext] = useState(null); // 다음 사진을 부를 위치 (null이면 끝)
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [openIndex, setOpenIndex] = useState(null); // 크게 보는 사진 번호
  const [showTop, setShowTop] = useState(false);

  const endRef = useRef(null);
  const requestId = useRef(0); // 이름 버튼을 빨리 바꿔도 마지막 요청만 화면에 반영
  const busy = useRef(false);

  const load = useCallback(async (after) => {
    const id = ++requestId.current;
    busy.current = true;
    setLoading(true);
    setError('');
    try {
      const data = await fetchGallery(dogId, after);
      if (id !== requestId.current) return;
      setItems((prev) => (after ? [...prev, ...data.items] : data.items));
      setNext(data.next);
      if (data.dogs) setDogs(data.dogs);
    } catch (err) {
      if (id === requestId.current) setError(err.message);
    } finally {
      if (id === requestId.current) {
        busy.current = false;
        setLoading(false);
      }
    }
  }, [dogId]);

  // 처음 열거나 반려견을 바꾸면 처음부터 다시 불러오기
  useEffect(() => {
    setItems([]);
    setNext(null);
    load(null);
    return () => { requestId.current += 1; };
  }, [load]);

  const loadMore = useCallback(() => {
    if (next && !busy.current && !error) load(next);
  }, [next, error, load]);

  // 목록 끝이 가까워지면 다음 30장 불러오기
  useEffect(() => {
    if (!next || !endRef.current) return undefined;
    const observer = new IntersectionObserver(
      (entries) => entries[0].isIntersecting && loadMore(),
      { rootMargin: '600px' }
    );
    observer.observe(endRef.current);
    return () => observer.disconnect();
  }, [next, loadMore]);

  // 화면 한 개 정도 내리면 '맨 위로' 버튼 표시
  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > window.innerHeight * 0.9);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const move = (index) => {
    if (index < 0 || index >= items.length) return;
    setOpenIndex(index);
    if (index >= items.length - 3) loadMore(); // 크게 보면서 넘길 때도 이어서 불러오기
  };

  // 날짜별로 묶기
  const groups = [];
  items.forEach((photo, index) => {
    const last = groups[groups.length - 1];
    if (last?.date === photo.date) last.photos.push({ photo, index });
    else groups.push({ date: photo.date, photos: [{ photo, index }] });
  });

  const total = dogs.filter((d) => dogId === null || d.id === dogId).reduce((sum, d) => sum + d.count, 0);

  return (
    <section aria-label="우리 아이 갤러리">
      <div className="flex items-baseline justify-between px-1">
        <h2 className="text-sm font-black text-amber-950">우리 아이 갤러리</h2>
        {total > 0 && <span className="text-[14px] text-gray-500">사진 {total.toLocaleString()}장</span>}
      </div>

      {/* 반려견이 여러 마리일 때만 이름 버튼 표시 */}
      {dogs.length > 1 && (
        <div className="flex flex-wrap gap-1.5 mt-3">
          {[{ id: null, name: '전체' }, ...dogs].map((d) => (
            <button
              key={d.id ?? 'all'}
              type="button"
              aria-pressed={dogId === d.id}
              onClick={() => setDogId(d.id)}
              className={`px-3 py-1.5 rounded-full text-[14px] font-extrabold border ${
                dogId === d.id ? 'bg-amber-500 text-white border-amber-500' : 'bg-white text-amber-900 border-amber-200'
              }`}
            >
              {d.name}
            </button>
          ))}
        </div>
      )}

      {groups.map((group) => (
        <div key={group.date} className="mt-4">
          <div className="flex items-center gap-2 mb-2">
            <span className="text-[14px] font-extrabold text-amber-900 shrink-0">{dateLabel(group.date)}</span>
            <span className="flex-1 h-px bg-amber-200" />
          </div>
          <div className="grid grid-cols-3 gap-1">
            {group.photos.map(({ photo, index }) => (
              <button
                key={photo.id}
                type="button"
                onClick={() => move(index)}
                aria-label={`${dateLabel(photo.date)} ${photo.dogName} 사진 크게 보기`}
                className="aspect-square rounded-lg overflow-hidden bg-amber-50"
              >
                <img src={photo.url} alt="" loading="lazy" decoding="async" className="w-full h-full object-cover" />
              </button>
            ))}
          </div>
        </div>
      ))}

      {!loading && !error && items.length === 0 && (
        <div className="mt-3 bg-white rounded-3xl p-6 border border-amber-100 text-center">
          <div className="text-xs font-extrabold text-amber-900">아직 도착한 사진이 없어요</div>
          <div className="text-[14px] text-gray-500 mt-1">유치원 선생님이 사진을 올리면 여기에 모아 보여 드려요.</div>
        </div>
      )}
      {loading && (
        <div className="py-5 text-center text-[14px] text-gray-500">
          {items.length > 0 ? '사진을 더 불러오는 중...' : '사진을 불러오는 중...'}
        </div>
      )}
      {error && (
        <div className="mt-3 bg-white rounded-2xl p-4 border border-amber-200 text-center text-[14px] text-gray-600">
          {error}
          <button type="button" onClick={() => load(items.length > 0 ? next : null)} className="block mx-auto mt-2 font-extrabold text-amber-700">
            다시 불러오기
          </button>
        </div>
      )}
      <div ref={endRef} className="h-px" />

      {/* 맨 위로 버튼 */}
      {showTop && openIndex === null && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 w-full max-w-[430px] px-4 flex justify-end pointer-events-none z-20">
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            aria-label="맨 위로"
            className="pointer-events-auto w-12 h-12 rounded-full bg-amber-900 text-amber-100 shadow-lg flex items-center justify-center"
          >
            <Icon name="arrowUp" className="w-6 h-6" />
          </button>
        </div>
      )}

      {openIndex !== null && items[openIndex] && (
        <PhotoViewer
          photo={items[openIndex]}
          hasPrev={openIndex > 0}
          hasNext={openIndex < items.length - 1}
          onPrev={() => move(openIndex - 1)}
          onNext={() => move(openIndex + 1)}
          onClose={() => setOpenIndex(null)}
          showToast={showToast}
        />
      )}
    </section>
  );
}

// ---------- 사진 크게 보기 ----------
function PhotoViewer({ photo, hasPrev, hasNext, onPrev, onNext, onClose, showToast }) {
  const touchX = useRef(null);

  // 뒤 화면이 같이 움직이지 않게
  useEffect(() => {
    const before = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = before; };
  }, []);

  // 컴퓨터에서는 키보드로도 넘기기
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft') onPrev();
      if (e.key === 'ArrowRight') onNext();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const handleSave = async () => {
    try {
      await downloadPhoto(photo.id);
      showToast('사진을 저장했습니다!');
    } catch (err) {
      showToast(err.message);
    }
  };

  const arrow = 'absolute top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-black/50 text-white flex items-center justify-center';

  return (
    <div className="fixed inset-0 z-40 bg-black flex justify-center">
      <div role="dialog" aria-modal="true" aria-label="사진 크게 보기" className="w-full max-w-[430px] flex flex-col">
        <div className="flex items-center justify-between px-4 py-3 text-white">
          <div>
            <div className="text-xs font-extrabold">{photo.dogName}</div>
            <div className="text-[14px] text-gray-300">{dateLabel(photo.date)}</div>
          </div>
          <button type="button" onClick={onClose} aria-label="닫기" className="w-11 h-11 flex items-center justify-center">
            <Icon name="x" className="w-6 h-6" />
          </button>
        </div>
        <div
          className="relative flex-1 min-h-0"
          onTouchStart={(e) => { touchX.current = e.touches.length === 1 ? e.touches[0].clientX : null; }}
          onTouchEnd={(e) => {
            if (touchX.current === null) return;
            const diff = touchX.current - e.changedTouches[0].clientX;
            touchX.current = null;
            if (diff > 40) onNext();
            if (diff < -40) onPrev();
          }}
        >
          <img key={photo.id} src={photo.url} alt={`${photo.dogName} 사진`} className="absolute inset-0 w-full h-full object-contain" />
          {hasPrev && (
            <button type="button" onClick={onPrev} aria-label="이전 사진" className={`${arrow} left-2`}>
              <Icon name="chevronLeft" className="w-6 h-6" />
            </button>
          )}
          {hasNext && (
            <button type="button" onClick={onNext} aria-label="다음 사진" className={`${arrow} right-2`}>
              <Icon name="chevronRight" className="w-6 h-6" />
            </button>
          )}
        </div>
        <div className="p-4">
          <button type="button" onClick={handleSave} className="w-full py-3 rounded-2xl bg-amber-500 text-white text-xs font-extrabold flex items-center justify-center gap-2">
            <Icon name="download" className="w-5 h-5" />
            사진 저장
          </button>
        </div>
      </div>
    </div>
  );
}

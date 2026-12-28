// 맨 위로 버튼 (갤러리 · 내 주변에서 함께 사용)
// showAfter: 몇 px 내렸을 때 나타날지 (없으면 화면 한 개 정도)
import React, { useEffect, useState } from 'react';
import Icon from './Icon';

export default function ScrollTopButton({ showAfter }) {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const onScroll = () => setShow(window.scrollY > (showAfter ?? window.innerHeight * 0.9));
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [showAfter]);

  if (!show) return null;
  return (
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
  );
}

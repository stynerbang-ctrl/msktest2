import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { LogoPin, LogoName } from './Logo';

// 첫 접속 인트로 (약 3초). 끝날 때 로고가 상단 로고 자리로 작아지며 이동합니다.
// 접속할 때 한 번만 나오고, 새로고침이나 메뉴 이동 때는 나오지 않습니다. (창을 닫았다 열면 다시 나옴)
const HOLD_MS = 2300; // 로고가 움직이기 시작하는 시간
const FLY_MS = 600; // 상단으로 이동하는 시간
const SEEN_KEY = 'msk_intro_seen';

// 발자국: [왼쪽, 위, 기울기, 나타나는 시간(초)]
const STEPS = [
  [-124, 281, 38, 0],
  [-66, 254, 34, 0.15],
  [-63, 193, 28, 0.3],
  [-14, 158, 22, 0.45],
  [-26, 100, 16, 0.6]
];

function alreadySeen() {
  try {
    return Boolean(sessionStorage.getItem(SEEN_KEY));
  } catch {
    return false;
  }
}

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export default function Intro() {
  const [open, setOpen] = useState(() => !alreadySeen());
  const introRef = useRef(null);
  const flying = useRef(false);

  // 인트로가 보이는 동안: 뒤 화면은 누를 수 없고, 상단 로고는 숨겨 둡니다.
  useLayoutEffect(() => {
    if (!open) return;
    const app = document.getElementById('root');
    document.documentElement.classList.add('is-intro');
    app.inert = true;
    try {
      sessionStorage.setItem(SEEN_KEY, '1');
    } catch {
      // 저장이 막힌 브라우저에서는 접속할 때마다 나옵니다
    }
    return () => {
      document.documentElement.classList.remove('is-intro');
      app.inert = false;
    };
  }, [open]);

  // 인트로 로고를 상단 로고의 위치와 크기로 옮긴 뒤 닫기
  const fly = useCallback((ms) => {
    const intro = introRef.current;
    if (!intro || flying.current) return;
    const pairs = [['.intro__pin', '.logo__pin'], ['.intro__name', '.logo__name']]
      .map(([from, to]) => [intro.querySelector(from), document.querySelector(to)]);
    if (reducedMotion() || !intro.getAnimations || pairs.some(([, to]) => !to)) {
      setOpen(false);
      return;
    }
    flying.current = true;
    intro.getAnimations({ subtree: true }).forEach((a) => a.finish()); // 건너뛰어도 완성된 로고에서 출발

    const options = { duration: ms, easing: 'cubic-bezier(.6, 0, .2, 1)', fill: 'forwards' };
    const moves = pairs.map(([el, target]) => {
      const a = el.getBoundingClientRect();
      const b = target.getBoundingClientRect();
      const move = `translate(${b.left - a.left}px, ${b.top - a.top}px) scale(${b.width / a.width}, ${b.height / a.height})`;
      return [el, move];
    });
    const flights = moves.map(([el, transform]) =>
      el.animate(
        [{ transformOrigin: '0 0', transform: 'none' }, { transformOrigin: '0 0', transform }],
        options
      )
    );
    flights.push(
      intro.querySelector('.intro__bg').animate(
        [{ opacity: 1 }, { opacity: 1, offset: 0.45 }, { opacity: 0 }],
        { duration: ms, fill: 'forwards' }
      ),
      intro.querySelector('.intro__skip').animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, fill: 'forwards' })
    );
    Promise.all(flights.map((f) => f.finished)).then(() => setOpen(false), () => setOpen(false));
  }, []);

  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => fly(FLY_MS), reducedMotion() ? 1500 : HOLD_MS);
    return () => clearTimeout(timer);
  }, [open, fly]);

  if (!open) return null;
  return createPortal(
    <section className="intro" ref={introRef} aria-label="멍세권 인트로">
      <div className="intro__bg" />
      <button type="button" className="intro__skip" onClick={() => fly(350)}>건너뛰기</button>
      <div className="intro__steps" aria-hidden="true">
        {STEPS.map(([left, top, rotate, delay]) => (
          <svg key={delay} viewBox="0 0 40 40" style={{ left, top, rotate: `${rotate}deg`, animationDelay: `${delay}s, 1.15s` }}>
            <ellipse cx="20" cy="27" rx="10" ry="8.5" />
            <circle cx="7" cy="18" r="4.5" />
            <circle cx="15" cy="9" r="4.8" />
            <circle cx="26" cy="9" r="4.8" />
            <circle cx="33" cy="18" r="4.5" />
          </svg>
        ))}
      </div>
      <div className="intro__logo">
        <LogoPin className="intro__pin" />
        <LogoName className="intro__name" />
      </div>
    </section>,
    document.body
  );
}

import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import Icon from './Icon';
import Intro from './Intro';
import { LogoPin, LogoName } from './Logo';

export default function Layout({ children, role, loggedIn, onLogout, toastMsg }) {
  const navigate = useNavigate();
  const [askLogout, setAskLogout] = useState(false); // 로그아웃 확인창

  // 확인창에서 로그아웃을 누르면: 로그인 화면으로 이동 (보던 회원 정보가 화면에 남지 않게)
  const confirmLogout = () => {
    setAskLogout(false);
    onLogout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex justify-center bg-[#EAE4DC]">
      <Intro />
      <div className="w-full max-w-[430px] min-h-screen bg-[#FFFBF2] shadow-2xl relative flex flex-col border-x border-amber-200/60">
        {/* 상단 헤더 */}
        <header className="h-[56px] px-4 bg-white/95 backdrop-blur-sm border-b border-amber-100 flex items-center justify-between sticky top-0 z-30">
          <div onClick={() => navigate('/kindergarten')} className="flex items-center gap-2 cursor-pointer">
            <LogoPin className="logo__pin" />
            <h1>
              <LogoName className="logo__name" />
            </h1>
          </div>

          {/* 로그인하면 회원 유형 + 로그아웃 버튼, 로그인 전에는 로그인 버튼 */}
          {loggedIn ? (
            <div className="flex items-center gap-2 shrink-0 whitespace-nowrap">
              <span
                className={`px-3 py-1.5 rounded-full text-[14px] font-extrabold shadow-2xs ${
                  role === 'teacher' ? 'bg-amber-900 text-amber-100' : 'bg-amber-100 text-amber-900'
                }`}
              >
                {role === 'teacher' ? '선생님' : '보호자'}
              </span>
              <button
                type="button"
                onClick={() => setAskLogout(true)}
                className="px-3 py-1.5 rounded-full text-[14px] font-extrabold bg-gray-200 text-gray-700 shadow-2xs"
              >
                로그아웃
              </button>
            </div>
          ) : (
            <button
              onClick={() => navigate('/login')}
              className="px-3 py-1.5 rounded-full text-[14px] font-extrabold bg-amber-500 text-white shadow-2xs"
            >
              로그인
            </button>
          )}
        </header>

        {/* 메인 컨텐츠 */}
        <main className="flex-1">{children}</main>

        {/* 로그아웃 확인창 */}
        {askLogout && (
          <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
            <div
              role="dialog"
              aria-modal="true"
              aria-label="로그아웃 확인"
              className="bg-white w-full max-w-[340px] rounded-3xl p-5 space-y-4 text-center"
            >
              <h2 className="text-sm font-black text-amber-950">로그아웃할까요?</h2>
              <p className="text-xs text-gray-700">작성 중인 내용이 있다면 저장되지 않아요.</p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setAskLogout(false)}
                  className="py-3 rounded-2xl bg-gray-200 text-gray-700 text-xs font-extrabold"
                >
                  취소
                </button>
                <button
                  type="button"
                  onClick={confirmLogout}
                  className="py-3 rounded-2xl bg-amber-500 text-white text-xs font-extrabold"
                >
                  로그아웃
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 토스트 알림 */}
        {toastMsg && (
          <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 w-[90%] max-w-[380px] bg-gray-900/95 text-white text-xs font-bold px-4 py-3 rounded-2xl shadow-xl text-center animate-fadeIn">
            {toastMsg}
          </div>
        )}

        {/* 하단 4개 메인 메뉴: 내 유치원 / 내 주변 / 커뮤니티 / 로그인(로그인 후에는 내 정보) */}
        <nav className="fixed bottom-0 w-full max-w-[430px] bg-white/95 backdrop-blur-md border-t border-amber-100 px-2 py-2 grid grid-cols-4 z-30">
          <NavLink
            to="/kindergarten"
            className={({ isActive }) =>
              `flex flex-col items-center gap-1 py-1 rounded-2xl transition ${
                isActive ? 'text-amber-600 font-extrabold' : 'text-gray-400 font-medium hover:text-gray-600'
              }`
            }
          >
            <Icon name="home" className="w-5 h-5" />
            <span className="text-[14px]">내 유치원</span>
          </NavLink>

          <NavLink
            to="/nearby"
            className={({ isActive }) =>
              `flex flex-col items-center gap-1 py-1 rounded-2xl transition ${
                isActive ? 'text-[#03C75A] font-extrabold' : 'text-gray-400 font-medium hover:text-gray-600'
              }`
            }
          >
            <Icon name="mapPin" className="w-5 h-5" />
            <span className="text-[14px]">내 주변</span>
          </NavLink>

          <NavLink
            to="/community"
            className={({ isActive }) =>
              `flex flex-col items-center gap-1 py-1 rounded-2xl transition ${
                isActive ? 'text-amber-600 font-extrabold' : 'text-gray-400 font-medium hover:text-gray-600'
              }`
            }
          >
            <Icon name="community" className="w-5 h-5" />
            <span className="text-[14px]">커뮤니티</span>
          </NavLink>

          <NavLink
            to="/login"
            className={({ isActive }) =>
              `flex flex-col items-center gap-1 py-1 rounded-2xl transition ${
                isActive ? 'text-amber-600 font-extrabold' : 'text-gray-400 font-medium hover:text-gray-600'
              }`
            }
          >
            <Icon name="user" className="w-5 h-5" />
            <span className="text-[14px]">{loggedIn ? '내 정보' : '로그인'}</span>
          </NavLink>
        </nav>
      </div>
    </div>
  );
}

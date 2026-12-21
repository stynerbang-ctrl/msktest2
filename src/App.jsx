import React, { useEffect, useState } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import MyKindergarten from './pages/MyKindergarten';
import MyNearby from './pages/MyNearby';
import Community from './pages/Community';
import Login from './pages/Login';
import { fetchMe, logout } from './lib/authApi';

// 로그인하지 않았을 때의 기본값
const GUEST = {
  loggedIn: false,
  id: null,
  role: 'owner',
  phone: '',
  name: '',
  nickname: '손님',
  address: '',
  dogs: [],
  dogName: '',
  dogBreed: ''
};

// 서버에서 받은 회원 정보 → 화면에서 쓰는 userInfo 모양으로 변환
// (기존 화면이 dogName/dogBreed를 쓰고 있어서 첫 번째 반려견을 넣어 둡니다)
function toUserInfo(user) {
  return {
    loggedIn: true,
    ...user,
    dogName: user.dogs?.[0]?.name || '',
    dogBreed: user.dogs?.[0]?.breed || ''
  };
}

export default function App() {
  const [role, setRole] = useState('owner'); // owner | teacher
  const [toastMsg, setToastMsg] = useState('');
  const [userInfo, setUserInfo] = useState(GUEST);

  // 새로고침해도 로그인 유지: 저장된 토큰으로 내 정보 다시 불러오기
  useEffect(() => {
    fetchMe().then((user) => {
      if (user) {
        setUserInfo(toUserInfo(user));
        setRole(user.role);
      }
    });
  }, []);

  const handleLogin = (user) => {
    setUserInfo(toUserInfo(user));
    setRole(user.role);
  };

  const handleLogout = () => {
    logout();
    setUserInfo(GUEST);
    setRole('owner');
    showToast('로그아웃되었습니다.');
  };

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 2800);
  };

  const toggleQuickRole = () => {
    // 로그인한 회원은 가입한 유형(보호자/선생님)으로 고정
    if (userInfo.loggedIn) {
      showToast('로그인한 회원은 가입 유형으로 고정됩니다.');
      return;
    }
    const nextRole = role === 'owner' ? 'teacher' : 'owner';
    setRole(nextRole);
    setUserInfo((prev) => ({
      ...prev,
      nickname: nextRole === 'teacher' ? '이솔이 선생님' : '보리 보호자님'
    }));
    showToast(
      nextRole === 'teacher'
        ? '👩‍🏫 선생님 모드로 전환되었습니다.'
        : '🐶 반려견 보호자 모드로 전환되었습니다.'
    );
  };

  return (
    <Layout role={role} toggleQuickRole={toggleQuickRole} toastMsg={toastMsg}>
      <Routes>
        <Route path="/" element={<Navigate to="/kindergarten" replace />} />
        <Route
          path="/kindergarten"
          element={<MyKindergarten role={role} userInfo={userInfo} showToast={showToast} />}
        />
        <Route
          path="/nearby"
          element={<MyNearby userAddress={userInfo.address} showToast={showToast} />}
        />
        <Route
          path="/community"
          element={<Community role={role} userInfo={userInfo} showToast={showToast} />}
        />
        <Route
          path="/login"
          element={
            <Login
              userInfo={userInfo}
              onLogin={handleLogin}
              onLogout={handleLogout}
              showToast={showToast}
            />
          }
        />
      </Routes>
    </Layout>
  );
}

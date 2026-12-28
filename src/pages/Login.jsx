import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { signup, login, formatPhone } from '../lib/authApi';
import PhotoGallery from '../components/PhotoGallery';
import PolicyModal, { PolicyLinks } from '../components/PolicyModal';
import DogFields, { newDog } from '../components/DogFields';
import {
  ChangePasswordModal,
  EditProfileModal,
  FindAccountModal,
  WithdrawModal
} from '../components/AccountModals';

const inputClass = 'w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-xs';

export default function Login({ userInfo, onLogin, onUserChange, onWithdrawn, showToast }) {
  const navigate = useNavigate();
  const [mode, setMode] = useState('login'); // login | signup
  const [selectedRole, setSelectedRole] = useState('owner');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [passwordCheck, setPasswordCheck] = useState('');
  const [name, setName] = useState('');
  const [nickname, setNickname] = useState('');
  const [address, setAddress] = useState('');
  const [dogs, setDogs] = useState([newDog()]);
  const [agreeTerms, setAgreeTerms] = useState(false); // 이용약관 동의
  const [over14, setOver14] = useState(false); // 만 14세 이상 확인
  const [policy, setPolicy] = useState(''); // '' | terms | privacy (자세히 보기)
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [modal, setModal] = useState(''); // '' | edit | password | withdraw | findId | findPassword
  const closeModal = () => setModal('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (mode === 'signup' && password !== passwordCheck) {
      setError('비밀번호 확인이 일치하지 않습니다.');
      return;
    }

    setLoading(true);
    try {
      let user;
      if (mode === 'signup') {
        user = await signup({
          role: selectedRole,
          phone,
          password,
          name,
          nickname,
          address,
          dogs: selectedRole === 'owner' ? dogs : [],
          agreeTerms,
          over14
        });
        showToast('회원가입이 완료되었습니다!');
      } else {
        user = await login(phone, password);
        showToast(`${user.nickname}님, 환영합니다!`);
      }
      onLogin(user);
      setPassword('');
      setPasswordCheck('');
      navigate('/kindergarten');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // ---------- 로그인된 상태: 내 정보 (로그아웃 버튼은 Layout.jsx 상단에 있음) ----------
  if (userInfo.loggedIn) {
    return (
      <div className="p-5 pb-24 space-y-4">
        <div className="bg-white rounded-3xl p-5 border border-amber-100 space-y-3">
          <div className="text-sm font-black text-amber-950">
            {userInfo.role === 'teacher' ? '유치원 선생님' : '반려견 보호자'}
          </div>
          <div className="text-xs text-gray-700 space-y-1">
            <div>이름: {userInfo.name}</div>
            <div>닉네임: {userInfo.nickname}</div>
            <div>아이디: {formatPhone(userInfo.phone)}</div>
            <div>사는 지역: {userInfo.address}</div>
          </div>
          {userInfo.role === 'owner' && userInfo.dogs?.length > 0 && (
            <div className="bg-amber-50 rounded-2xl p-3 text-xs space-y-1">
              <div className="font-extrabold text-amber-900">우리 아이들</div>
              {userInfo.dogs.map((d) => (
                <div key={d.id}>{d.name} ({d.breed})</div>
              ))}
            </div>
          )}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setModal('edit')}
              className="py-3 rounded-2xl bg-amber-500 text-white text-xs font-extrabold"
            >
              회원정보 수정
            </button>
            <button
              type="button"
              onClick={() => setModal('password')}
              className="py-3 rounded-2xl bg-amber-100 text-amber-900 text-xs font-extrabold"
            >
              비밀번호 변경
            </button>
          </div>
          <div className="text-center">
            <button
              type="button"
              onClick={() => setModal('withdraw')}
              className="px-3 py-2 text-[14px] text-gray-400 underline"
            >
              회원탈퇴
            </button>
          </div>
        </div>

        {/* 보호자: 유치원에서 올려 준 우리 아이 사진 모아보기 */}
        {userInfo.role === 'owner' && <PhotoGallery showToast={showToast} />}
        <PolicyLinks />

        {modal === 'edit' && (
          <EditProfileModal
            userInfo={userInfo}
            onClose={closeModal}
            onSaved={(data) => {
              onUserChange(data.user);
              showToast(data.message);
              closeModal();
            }}
          />
        )}
        {modal === 'password' && (
          <ChangePasswordModal
            onClose={closeModal}
            onSaved={(data) => {
              showToast(data.message);
              closeModal();
            }}
          />
        )}
        {modal === 'withdraw' && (
          <WithdrawModal
            onClose={closeModal}
            onDone={(data) => {
              closeModal();
              setMode('login');
              onWithdrawn(data.message);
            }}
          />
        )}
      </div>
    );
  }

  // ---------- 로그인 / 회원가입 폼 ----------
  return (
    <div className="p-5 pb-24 space-y-4">
      <div className="bg-white rounded-3xl p-5 border border-amber-100 space-y-4">
        <div className="grid grid-cols-2 bg-gray-100 p-1 rounded-2xl">
          <button
            type="button"
            onClick={() => { setMode('login'); setError(''); }}
            className={`py-2 rounded-xl text-xs font-extrabold ${mode === 'login' ? 'bg-white shadow-2xs' : 'text-gray-500'}`}
          >
            로그인
          </button>
          <button
            type="button"
            onClick={() => { setMode('signup'); setError(''); }}
            className={`py-2 rounded-xl text-xs font-extrabold ${mode === 'signup' ? 'bg-white shadow-2xs' : 'text-gray-500'}`}
          >
            회원가입
          </button>
        </div>

        {mode === 'signup' && (
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setSelectedRole('owner')}
              className={`p-3 rounded-2xl border-2 text-xs font-extrabold ${selectedRole === 'owner' ? 'border-amber-500 bg-amber-50' : 'border-gray-200'}`}
            >
              반려견 보호자
            </button>
            <button
              type="button"
              onClick={() => setSelectedRole('teacher')}
              className={`p-3 rounded-2xl border-2 text-xs font-extrabold ${selectedRole === 'teacher' ? 'border-amber-500 bg-amber-50' : 'border-gray-200'}`}
            >
              유치원 선생님
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(formatPhone(e.target.value))}
            placeholder="휴대폰 번호 (아이디)"
            className={inputClass}
            required
          />
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={mode === 'signup' ? '비밀번호 (8자 이상)' : '비밀번호'}
            className={inputClass}
            required
          />

          {mode === 'signup' && (
            <>
              <input
                type="password"
                value={passwordCheck}
                onChange={(e) => setPasswordCheck(e.target.value)}
                placeholder="비밀번호 확인"
                className={inputClass}
                required
              />
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="이름"
                className={inputClass}
                required
              />
              <input
                type="text"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="닉네임"
                className={inputClass}
                required
              />

              {selectedRole === 'owner' && <DogFields dogs={dogs} onChange={setDogs} />}

              <div className="space-y-1">
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="사는 지역 (예: 전남 순천시)"
                  className={inputClass}
                  required
                />
                <p className="px-1 text-[13px] text-gray-500">시·군·구까지만 적어 주세요.</p>
              </div>

              <div className="rounded-2xl border border-amber-200 divide-y divide-amber-100 text-[14px]">
                {[
                  { label: '이용약관에 동의합니다', checked: agreeTerms, onChange: setAgreeTerms, detail: 'terms' },
                  { label: '만 14세 이상입니다', checked: over14, onChange: setOver14 }
                ].map((item) => (
                  <div key={item.label} className="flex items-center justify-between gap-2 pr-3">
                    <label className="flex flex-1 items-center gap-2.5 px-3 py-3 font-bold text-gray-800">
                      <input
                        type="checkbox"
                        checked={item.checked}
                        onChange={(e) => item.onChange(e.target.checked)}
                        className="w-5 h-5 shrink-0 accent-amber-500"
                      />
                      {item.label}
                    </label>
                    {item.detail && (
                      <button type="button" onClick={() => setPolicy(item.detail)} className="shrink-0 py-2 text-gray-500 underline">
                        자세히 보기
                      </button>
                    )}
                  </div>
                ))}
                <div className="flex items-start justify-between gap-2 p-3 bg-amber-50 rounded-b-2xl">
                  <p className="leading-relaxed text-amber-950">
                    <strong>개인정보 안내</strong>
                    <br />
                    가입에 꼭 필요한 정보만 받고, 탈퇴하면 바로 삭제해요.
                  </p>
                  <button type="button" onClick={() => setPolicy('privacy')} className="shrink-0 text-gray-500 underline">
                    자세히 보기
                  </button>
                </div>
              </div>
            </>
          )}

          {error && <div className="text-[14px] text-red-500 font-bold">{error}</div>}

          <button
            type="submit"
            disabled={loading || (mode === 'signup' && !(agreeTerms && over14))}
            className="w-full py-3 rounded-2xl bg-amber-500 text-white text-xs font-extrabold disabled:opacity-60"
          >
            {loading ? '처리 중...' : mode === 'login' ? '로그인' : '회원가입'}
          </button>
        </form>

        {mode === 'login' && (
          <div className="flex justify-center items-center text-[14px] text-gray-500">
            <button type="button" onClick={() => setModal('findId')} className="px-3 py-1 underline">
              아이디 찾기
            </button>
            <span className="text-gray-300">|</span>
            <button type="button" onClick={() => setModal('findPassword')} className="px-3 py-1 underline">
              비밀번호 찾기
            </button>
          </div>
        )}
      </div>

      {mode === 'login' && <PolicyLinks />}
      {policy && <PolicyModal type={policy} onClose={() => setPolicy('')} />}

      {(modal === 'findId' || modal === 'findPassword') && (
        <FindAccountModal
          initialTab={modal === 'findId' ? 'id' : 'password'}
          onClose={closeModal}
          onReset={(data, resetPhone) => {
            setPhone(resetPhone);
            setPassword('');
            setError('');
            showToast(data.message);
            closeModal();
          }}
        />
      )}
    </div>
  );
}

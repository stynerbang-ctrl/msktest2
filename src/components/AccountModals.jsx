import React, { useEffect, useState } from 'react';
import {
  changePassword,
  fetchWithdrawInfo,
  findId,
  formatPhone,
  resetPassword,
  updateProfile,
  withdraw
} from '../lib/authApi';
import DogFields from './DogFields';

const inputClass = 'w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-xs';
const labelClass = 'block space-y-1.5 text-[14px] font-extrabold text-amber-900';

// ---------- 공통: 창 틀 ----------
function Modal({ title, danger, onClose, children }) {
  return (
    <div className="fixed inset-0 z-50 !m-0 bg-black/50 flex items-center justify-center p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="bg-white w-full max-w-[390px] max-h-[88vh] overflow-y-auto rounded-3xl p-5 space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 className={`text-sm font-black ${danger ? 'text-red-600' : 'text-amber-950'}`}>{title}</h2>
          <button type="button" onClick={onClose} aria-label="닫기" className="px-2 py-1 text-sm text-gray-400">
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function Buttons({ onClose, closeText = '취소', submitText, busy, disabled, danger }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <button type="button" onClick={onClose} className="py-3 rounded-2xl bg-gray-200 text-gray-700 text-xs font-extrabold">
        {closeText}
      </button>
      <button
        type="submit"
        disabled={busy || disabled}
        className={`py-3 rounded-2xl text-white text-xs font-extrabold disabled:opacity-40 ${danger ? 'bg-red-500' : 'bg-amber-500'}`}
      >
        {busy ? '처리 중...' : submitText}
      </button>
    </div>
  );
}

const ErrorText = ({ children }) =>
  children ? <div role="alert" className="text-[14px] text-red-500 font-bold">{children}</div> : null;

// 저장 중 표시와 오류 문구를 함께 관리
function useSubmit() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async (work) => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await work();
    } catch (err) {
      setError(err.message);
      setBusy(false);
      return;
    }
    setBusy(false);
  };
  return { busy, error, setError, submit };
}

function PasswordInput({ value, onChange, placeholder, isNew }) {
  return (
    <input
      type="password"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      aria-label={placeholder}
      autoComplete={isNew ? 'new-password' : 'current-password'}
      minLength={isNew ? 8 : undefined}
      className={inputClass}
      required
    />
  );
}

// ---------- 회원정보 수정 ----------
export function EditProfileModal({ userInfo, onClose, onSaved }) {
  const isOwner = userInfo.role === 'owner';
  const [name, setName] = useState(userInfo.name);
  const [nickname, setNickname] = useState(userInfo.nickname);
  const [address, setAddress] = useState(userInfo.address);
  const [dogs, setDogs] = useState(userInfo.dogs || []);
  const { busy, error, submit } = useSubmit();

  const removed = (userInfo.dogs || []).filter((d) => !dogs.some((x) => x.id === d.id));

  const handleSubmit = (e) => {
    e.preventDefault();
    submit(async () => onSaved(await updateProfile({ name, nickname, address, dogs: isOwner ? dogs : [] })));
  };

  return (
    <Modal title="회원정보 수정" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-3">
        <label className={labelClass}>
          <span>아이디 (변경 불가)</span>
          <input value={formatPhone(userInfo.phone)} disabled className={`${inputClass} bg-gray-50 text-gray-400 font-normal`} />
        </label>
        {[
          ['이름', name, setName, 50],
          ['닉네임', nickname, setNickname, 50],
          ['주소 (내 주변 지도 기준)', address, setAddress, 255]
        ].map(([label, value, setValue, max]) => (
          <label key={label} className={labelClass}>
            <span>{label}</span>
            <input
              type="text"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              maxLength={max}
              className={`${inputClass} text-gray-900 font-normal`}
              required
            />
          </label>
        ))}
        {isOwner && <DogFields dogs={dogs} onChange={setDogs} />}
        {removed.length > 0 && (
          <p className="text-[14px] text-red-500 font-bold">
            저장하면 {removed.map((d) => d.name).join(', ')}의 특이사항·소통창·그림일기·유치원 등록 정보가 함께
            삭제되고, 복구할 수 없습니다.
          </p>
        )}
        <ErrorText>{error}</ErrorText>
        <Buttons onClose={onClose} submitText="저장" busy={busy} />
      </form>
    </Modal>
  );
}

// ---------- 비밀번호 변경 ----------
export function ChangePasswordModal({ onClose, onSaved }) {
  const [password, setPassword] = useState('');
  const [next, setNext] = useState('');
  const [check, setCheck] = useState('');
  const { busy, error, setError, submit } = useSubmit();

  const handleSubmit = (e) => {
    e.preventDefault();
    if (next !== check) return setError('새 비밀번호 확인이 일치하지 않습니다.');
    submit(async () => onSaved(await changePassword(password, next)));
  };

  return (
    <Modal title="비밀번호 변경" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-3">
        <PasswordInput value={password} onChange={setPassword} placeholder="현재 비밀번호" />
        <PasswordInput value={next} onChange={setNext} placeholder="새 비밀번호 (8자 이상)" isNew />
        <PasswordInput value={check} onChange={setCheck} placeholder="새 비밀번호 확인" isNew />
        <ErrorText>{error}</ErrorText>
        <Buttons onClose={onClose} submitText="변경하기" busy={busy} />
      </form>
    </Modal>
  );
}

// ---------- 회원탈퇴 ----------
export function WithdrawModal({ onClose, onDone }) {
  const [info, setInfo] = useState(null);
  const [agree, setAgree] = useState(false);
  const [password, setPassword] = useState('');
  const { busy, error, setError, submit } = useSubmit();

  useEffect(() => {
    let cancelled = false;
    fetchWithdrawInfo()
      .then((data) => !cancelled && setInfo(data))
      .catch((err) => !cancelled && setError(err.message));
    return () => { cancelled = true; };
  }, []);

  const handleSubmit = (e) => {
    e.preventDefault();
    submit(async () => onDone(await withdraw(password)));
  };

  if (info?.activeMembers > 0) {
    return (
      <Modal title="회원탈퇴" danger onClose={onClose}>
        <p className="text-xs text-gray-700">
          유치원에 등록했거나 신청한 보호자가 <b>{info.activeMembers}명</b> 있어서 지금은 탈퇴할 수 없습니다.
          탈퇴하면 다른 보호자의 사진과 그림일기까지 사라지기 때문이에요.
        </p>
        <button type="button" onClick={onClose} className="w-full py-3 rounded-2xl bg-gray-200 text-gray-700 text-xs font-extrabold">
          확인
        </button>
      </Modal>
    );
  }

  return (
    <Modal title="회원탈퇴" danger onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-3">
        <p className="text-xs text-gray-700">
          탈퇴하면 계정과 아래 정보가 <b>모두 삭제되며 복구할 수 없습니다.</b> 같은 번호로 다시 가입해도 이전
          기록은 돌아오지 않습니다.
        </p>
        <div className="bg-red-50 rounded-2xl p-3 text-xs text-gray-700 space-y-1.5">
          <div className="font-extrabold text-red-600">삭제되는 내용</div>
          {!info && !error && <div className="text-gray-400">불러오는 중...</div>}
          {info?.items.map((it) => (
            <div key={it.label} className="flex justify-between gap-2">
              <span>{it.label}</span>
              <b className="shrink-0">{it.count}{it.unit}</b>
            </div>
          ))}
          <div className="text-[14px] text-gray-500 pt-1">내가 쓴 글에 다른 분이 단 댓글도 함께 삭제됩니다.</div>
        </div>
        <label className="flex items-start gap-2 text-xs text-gray-700">
          <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 w-4 h-4 shrink-0" />
          <span>위 내용을 확인했으며, 삭제된 정보는 복구할 수 없음에 동의합니다.</span>
        </label>
        <PasswordInput value={password} onChange={setPassword} placeholder="비밀번호를 다시 입력해 주세요" />
        <ErrorText>{error}</ErrorText>
        <Buttons onClose={onClose} submitText="탈퇴하기" busy={busy} disabled={!info || !agree || !password} danger />
      </form>
    </Modal>
  );
}

// ---------- 아이디 · 비밀번호 찾기 ----------
export function FindAccountModal({ initialTab = 'id', onClose, onReset }) {
  const [tab, setTab] = useState(initialTab); // id | password
  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [nickname, setNickname] = useState('');
  const [next, setNext] = useState('');
  const [check, setCheck] = useState('');
  const [found, setFound] = useState(null);
  const { busy, error, setError, submit } = useSubmit();

  const changeTab = (value) => {
    setTab(value);
    setError('');
    setFound(null);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (tab === 'id') {
      setFound(null);
      return submit(async () => setFound((await findId(name, nickname)).items));
    }
    if (next !== check) return setError('새 비밀번호 확인이 일치하지 않습니다.');
    submit(async () => onReset(await resetPassword({ phone, name, nickname, newPassword: next }), phone));
  };

  const field = (label, value, onChange, type = 'text') => (
    <input
      type={type}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={label}
      aria-label={label}
      className={inputClass}
      required
    />
  );

  return (
    <Modal title="아이디 · 비밀번호 찾기" onClose={onClose}>
      <div className="grid grid-cols-2 bg-gray-100 p-1 rounded-2xl">
        {[['id', '아이디 찾기'], ['password', '비밀번호 찾기']].map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => changeTab(value)}
            className={`py-2 rounded-xl text-xs font-extrabold ${tab === value ? 'bg-white shadow-2xs' : 'text-gray-500'}`}
          >
            {label}
          </button>
        ))}
      </div>
      <form onSubmit={handleSubmit} className="space-y-3">
        <p className="text-[14px] text-gray-500">
          {tab === 'id'
            ? '가입할 때 쓴 이름과 닉네임을 입력해 주세요.'
            : '휴대폰 번호, 이름, 닉네임이 가입 정보와 모두 같으면 새 비밀번호로 바꿀 수 있습니다.'}
        </p>
        {tab === 'password' && field('휴대폰 번호 (아이디)', phone, (v) => setPhone(formatPhone(v)), 'tel')}
        {field('이름', name, setName)}
        {field('닉네임', nickname, setNickname)}
        {tab === 'password' && (
          <>
            <PasswordInput value={next} onChange={setNext} placeholder="새 비밀번호 (8자 이상)" isNew />
            <PasswordInput value={check} onChange={setCheck} placeholder="새 비밀번호 확인" isNew />
          </>
        )}
        {found && (
          <div role="status" className="bg-amber-50 rounded-2xl p-3 text-xs space-y-1">
            <div className="font-extrabold text-amber-900">가입된 아이디</div>
            {found.map((it, i) => (
              <div key={i}>{it.phone} ({it.role === 'teacher' ? '선생님' : '보호자'})</div>
            ))}
          </div>
        )}
        <ErrorText>{error}</ErrorText>
        <Buttons onClose={onClose} closeText="닫기" submitText={tab === 'id' ? '아이디 찾기' : '비밀번호 바꾸기'} busy={busy} />
      </form>
    </Modal>
  );
}

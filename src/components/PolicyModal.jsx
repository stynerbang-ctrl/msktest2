// 이용약관 · 개인정보 처리방침 (회원가입, 로그인, 내 정보 화면의 '자세히 보기')
import React, { useState } from 'react';

const POLICIES = {
  terms: {
    title: '이용약관',
    summary: ['반려견 유치원을 위한 무료 서비스예요', '언제든지 탈퇴할 수 있어요', '다른 사람에게 피해를 주는 글과 사진은 삭제될 수 있어요'],
    sections: [
      ['1. 서비스 소개', ['멍세권은 보호자와 유치원 선생님이 사진, 그림일기, 공지사항을 나누고 주변 반려견 시설을 찾는 서비스입니다.', '러닝크루(Learning Crew)가 교육용 프로젝트로 만들어 무료로 제공합니다.']],
      ['2. 회원가입과 탈퇴', ['만 14세 이상이면 가입할 수 있고, 본인의 정보를 정확히 입력해야 합니다.', '내 정보 화면에서 탈퇴할 수 있습니다. 등록된 보호자가 있는 유치원의 선생님은 보호자를 정리한 뒤 탈퇴할 수 있습니다.']],
      ['3. 하면 안 되는 일', ['다른 사람의 정보로 가입하거나 허락 없이 다른 사람의 사진을 올리는 일', '욕설, 광고, 사실과 다른 후기를 올리는 일']],
      ['4. 글과 사진', ['올린 글과 사진의 권리는 올린 사람에게 있습니다.', '규칙에 어긋나는 글과 사진은 삭제될 수 있습니다.']],
      ['5. AI가 만든 결과', ['사진 분류, 그림일기, 온라인 후기 점수는 AI가 만든 결과라 틀릴 수 있습니다. 참고용으로 이용해 주세요.']]
    ]
  },
  privacy: {
    title: '개인정보 처리방침',
    summary: ['서비스에 꼭 필요한 정보만 받아요', '광고에 쓰거나 다른 곳에 팔지 않아요', '탈퇴하면 바로 삭제해요'],
    sections: [
      ['1. 받는 정보와 쓰는 곳', ['휴대폰 번호, 비밀번호: 로그인과 본인 확인 (비밀번호는 알아볼 수 없게 바꿔 저장)', '이름, 닉네임: 유치원 등록 확인, 글과 후기의 작성자 표시', '사는 지역(시·군·구): 내 주변 시설의 기준 위치', '반려견 이름, 견종, 사진: 유치원 등록, 사진 분류, 그림일기', '글, 댓글, 소통창 대화, 후기: 해당 기능 제공']],
      ['2. 동의 없이 받는 이유', ['위 정보는 서비스를 제공하는 데 꼭 필요해서, 개인정보 보호법 제15조 제1항 제4호(계약 이행)에 따라 따로 동의를 받지 않고 이 방침으로 알려 드립니다.']],
      ['3. 다른 사람에게 보이는 정보', ['유치원에 등록을 신청하면 그 유치원의 선생님에게 이름, 닉네임, 휴대폰 번호, 반려견 정보가 보입니다. 신청할 때 따로 동의를 받습니다.', '후기와 커뮤니티 글은 닉네임과 함께 공개됩니다.']],
      ['4. 현재 위치', ['내 주변 화면에서 브라우저가 허락을 받은 뒤에만 사용합니다. 멍세권에는 저장하지 않으며, 지도 표시와 지역 이름 확인을 위해 네이버 지도로 전달됩니다.']],
      ['5. 보관 기간과 삭제', ['회원으로 있는 동안 보관하고, 탈퇴하면 바로 삭제합니다.', '글, 사진, 후기는 직접 삭제할 수도 있습니다.']],
      ['6. 함께 이용하는 회사', ['Vercel (미국): 웹사이트 운영', 'Cloudflare (미국): 사진 보관, 그림 AI', 'Google Cloud (미국): 사진 분류 AI, 일기 글 AI', '네이버클라우드 (한국): 지도와 지역 검색', '서비스를 이용할 때 필요한 정보만 암호화된 통신으로 전달하며, 원하지 않으면 회원탈퇴로 중단할 수 있습니다.']],
      ['7. 내 정보에 대한 권리', ['내 정보 화면에서 언제든지 보고, 고치고, 탈퇴할 수 있습니다. 다른 요청은 아래 이메일로 보내 주세요.']],
      ['8. 문의', ['담당: 러닝크루(Learning Crew)', '이메일: styner12@naver.com']]
    ]
  }
};

export default function PolicyModal({ type, onClose }) {
  const policy = POLICIES[type];
  return (
    <div className="fixed inset-0 z-50 !m-0 bg-black/50 flex items-center justify-center p-4">
      <div role="dialog" aria-modal="true" aria-label={policy.title} className="bg-white w-full max-w-[390px] max-h-[88vh] flex flex-col rounded-3xl overflow-hidden">
        <div className="flex items-center justify-between px-5 pt-5 pb-3">
          <h2 className="text-sm font-black text-amber-950">{policy.title}</h2>
          <button type="button" onClick={onClose} aria-label="닫기" className="px-2 py-1 text-sm text-gray-400">✕</button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 pb-4 space-y-4">
          <ul className="bg-amber-50 rounded-2xl p-3.5 space-y-1 text-[14px] font-extrabold text-amber-950">
            {policy.summary.map((text) => <li key={text}>{text}</li>)}
          </ul>
          {policy.sections.map(([title, lines]) => (
            <section key={title} className="space-y-1">
              <h3 className="text-[14px] font-extrabold text-gray-900">{title}</h3>
              <ul className="list-disc pl-4 space-y-1 text-[14px] leading-relaxed text-gray-600">
                {lines.map((line) => <li key={line}>{line}</li>)}
              </ul>
            </section>
          ))}
          <p className="text-[13px] text-gray-400">시행일: 2026년 12월 28일</p>
        </div>
        <div className="px-5 py-3 border-t border-gray-100">
          <button type="button" onClick={onClose} className="w-full py-3 rounded-2xl bg-amber-500 text-white text-xs font-extrabold">확인</button>
        </div>
      </div>
    </div>
  );
}

// 화면 아래쪽 링크 (로그인 · 내 정보 화면)
export function PolicyLinks() {
  const [type, setType] = useState('');
  return (
    <div className="flex justify-center items-center text-[13px] text-gray-400">
      <button type="button" onClick={() => setType('terms')} className="px-3 py-1 underline">이용약관</button>
      <span className="text-gray-300">|</span>
      <button type="button" onClick={() => setType('privacy')} className="px-3 py-1 font-bold underline">개인정보 처리방침</button>
      {type && <PolicyModal type={type} onClose={() => setType('')} />}
    </div>
  );
}

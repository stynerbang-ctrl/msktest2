// 순천 · 여수 · 광양 강아지 유치원의 AI 분석 점수
// 온라인 후기 문장을 AI가 1~5점으로 매긴 결과입니다. (지역별 평점 csv의 문장수 · 평균점수_5점)
// 점수가 새로 나오면 sentences(문장수)와 average(평균점수)만 바꾸면 됩니다.
// 이름 · 업종 · 주소 · 좌표 · 링크는 네이버 지역 검색에서 확인했습니다. (2026-12-24)
const SCORES = [
  { city: '순천', name: '바르개맛있개', category: '', sentences: 268, average: 4.29, address: '순천시 왕궁길 82 1층', lat: 34.9573817, lng: 127.5327381, link: 'https://www.instagram.com/bargae_pet' },
  { city: '순천', name: '개털깎는마리오', category: '반려동물미용', sentences: 223, average: 4.13, address: '순천시 해룡면 삼동길 2-13', lat: 34.9447205, lng: 127.5353465, link: '' },
  { city: '순천', name: '견과 하루', category: '반려동물미용', sentences: 92, average: 4.36, address: '순천시 연향1로 27 1층', lat: 34.9450194, lng: 127.5172795, link: 'https://blog.naver.com/daywithpuppy/223916407111' },
  { city: '순천', name: '독앤트리 애견유치원&애견카페', category: '', sentences: 335, average: 3.93, address: '순천시 해룡면 선창길 45', lat: 34.9327960, lng: 127.5688208, link: 'https://dogntree.com/' },
  { city: '순천', name: '비마인독', category: '반려동물미용', sentences: 51, average: 4.41, address: '순천시 조례못등2길 11-4 1층', lat: 34.9514065, lng: 127.5295688, link: 'http://instagram.com/bemine_dog' },
  { city: '순천', name: '멍텔스컴바인 & 묭실묭실', category: '반려동물미용', sentences: 91, average: 4.07, address: '순천시 대석길 26 2층', lat: 34.9456140, lng: 127.5250678, link: 'https://www.instagram.com/myongsilx2' },
  { city: '순천', name: '하이댕스', category: '', sentences: 60, average: 3.97, address: '순천시 남신월1길 8-26', lat: 34.9550952, lng: 127.5202329, link: 'https://www.instagram.com/hi_daengs__' },
  { city: '순천', name: '서당개', category: '반려동물호텔', sentences: 100, average: 3.81, address: '순천시 연향번영8길 22 2층', lat: 34.9500412, lng: 127.5162191, link: 'https://pf.kakao.com/_sbpLG' },
  { city: '순천', name: '피카부', category: '반려동물호텔', sentences: 29, average: 3.97, address: '순천시 왕궁2길 69 1층', lat: 34.9548543, lng: 127.5337601, link: 'https://blog.naver.com/jdain100' },
  { city: '순천', name: '뷰티몽&플레이몽', category: '반려동물미용', sentences: 28, average: 3.64, address: '순천시 비봉2길 9 3층', lat: 34.9719463, lng: 127.5208742, link: 'https://www.instagram.com/beauty._.mong' },
  { city: '순천', name: '강세구', category: '반려동물미용', sentences: 8, average: 3.88, address: '순천시 남산로 55-1 1층', lat: 34.9397540, lng: 127.4946542, link: 'https://www.instagram.com/kangsegoo_' },
  { city: '순천', name: '뽀송댕댕', category: '반려동물미용', sentences: 1, average: 3.0, address: '순천시 풍덕새길 69-8 1층 2호', lat: 34.9389197, lng: 127.4943930, link: 'https://www.instagram.com/posong_dog_' },
  { city: '여수', name: '포근하개', category: '반려동물호텔', sentences: 708, average: 4.82, address: '여수시 장성1길 26 1층', lat: 34.7546891, lng: 127.6544440, link: 'https://pogeunhagae-4597.app-vision.org' },
  { city: '여수', name: '소소하개 애견유치원 애견호텔', category: '반려동물호텔', sentences: 397, average: 4.69, address: '여수시 선소로 51 4층', lat: 34.7574363, lng: 127.6665770, link: 'https://www.instagram.com/sosohadog_official' },
  { city: '여수', name: '땡큐멍냥', category: '반려동물미용', sentences: 44, average: 4.67, address: '여수시 소호로 471 2층', lat: 34.7448640, lng: 127.6524240, link: 'https://www.instagram.com/thanks_petsalon' },
  { city: '여수', name: '스토리멍 여수애견호텔 애견유치원', category: '반려동물호텔', sentences: 1204, average: 4.52, address: '여수시 덕양로 145-33 2층', lat: 34.7723761, lng: 127.6355523, link: 'https://blog.naver.com/p2love2' },
  { city: '여수', name: '포포퍼피', category: '', sentences: 35, average: 4.5, address: '여수시 신월로 686-18 1층', lat: 34.7313464, lng: 127.7188269, link: 'https://blog.naver.com/fofopuppy' },
  { city: '여수', name: '채널독', category: '반려동물미용', sentences: 131, average: 4.5, address: '여수시 신월로 652 2층', lat: 34.7294282, lng: 127.7162302, link: '' },
  { city: '여수', name: '퍼피케어유치원& 호텔&주말놀이방', category: '반려동물호텔', sentences: 336, average: 4.26, address: '여수시 여문문화길 51 상가 2층', lat: 34.7522479, lng: 127.7023346, link: 'https://blog.naver.com/puppycare_' },
  { city: '여수', name: '멍냥멍냥', category: '반려동물미용', sentences: 42, average: 3.5, address: '여수시 미평로 24', lat: 34.7653814, lng: 127.7076013, link: 'https://blog.naver.com/mnmn_76' },
  { city: '여수', name: '삼멍삼냥', category: '반려동물호텔', sentences: 86, average: 3.33, address: '여수시 만성로 30 2층', lat: 34.7693309, lng: 127.6991451, link: 'https://www.instagram.com/3mung3nyang' },
  { city: '여수', name: '룰루랄라네', category: '반려동물호텔', sentences: 114, average: 3.38, address: '여수시 새터로 83 2층', lat: 34.7633155, lng: 127.6752371, link: '' },
  { city: '여수', name: '꼬숩', category: '반려동물미용', sentences: 659, average: 3.0, address: '여수시 신기북6길 10 1층', lat: 34.7629410, lng: 127.6737502, link: 'https://www.instagram.com/kkosup/' },
  { city: '광양', name: '오늘도신나개', category: '반려동물호텔', sentences: 47, average: 5.0, address: '광양시 광양읍 대림1길 16 2호', lat: 34.9680560, lng: 127.5645692, link: 'https://www.instagram.com/sinnagaeplay' },
  { city: '광양', name: '댕스히얼', category: '반려동물호텔', sentences: 533, average: 4.13, address: '광양시 구마4길 23 2층', lat: 34.9476117, lng: 127.6891061, link: 'https://www.instagram.com/daengs_here' },
  { city: '광양', name: '멍멍아이리온', category: '반려동물호텔', sentences: 430, average: 4.07, address: '광양시 용장길 207', lat: 34.9435369, lng: 127.6585243, link: '' },
  { city: '광양', name: '안녕멍멍아', category: '반려동물호텔', sentences: 307, average: 3.92, address: '광양시 광양읍 서천1길 22-13 1층', lat: 34.9697180, lng: 127.5793550, link: 'http://pf.kakao.com/_xohyxlC' },
  { city: '광양', name: '댕댕살롱', category: '반려동물미용', sentences: 188, average: 3.7, address: '광양시 눈소5길 35-8', lat: 34.9378794, lng: 127.7098360, link: 'https://www.instagram.com/deng_salon' },
  { city: '광양', name: '스프링 댕댕', category: '반려동물미용', sentences: 182, average: 3.69, address: '광양시 광양읍 매천로 736 1층', lat: 34.9785323, lng: 127.5771298, link: 'https://www.instagram.com/spring__daengdaeng' },
  { city: '광양', name: '멍멍왈왈', category: '반려동물미용', sentences: 162, average: 3.5, address: '광양시 광양읍 서평2길 2 2층', lat: 34.9763937, lng: 127.5753470, link: 'https://www.instagram.com/meongwal08' }
];

// 후기가 적은 곳의 점수가 너무 높거나 낮게 나오지 않도록 모든 지역을 같은 공식으로 보정합니다.
// (문장수 × 평균점수 + 50 × 3.2) ÷ (문장수 + 50)
const BASE_SCORE = 3.2;
const BASE_COUNT = 50;
const MIN_SENTENCES = 10; // 이보다 적으면 점수 대신 '분석할 후기 부족'으로 표시

const withScore = SCORES.map((one) => ({
  ...one,
  enough: one.sentences >= MIN_SENTENCES,
  score: (one.sentences * one.average + BASE_COUNT * BASE_SCORE) / (one.sentences + BASE_COUNT)
}));

const simplify = (text = '') => text.replace(/[^0-9a-z가-힣]/gi, '').toLowerCase();

// 지역 이름('전남 순천시' 등)에 해당하는 유치원 목록
export const scoresInArea = (areaName = '') => withScore.filter((one) => areaName.includes(`${one.city}시`));

// 네이버 검색 결과와 이름 · 지역이 같은 유치원의 점수 (없으면 null)
export const findScore = (title, address = '') =>
  withScore.find((one) => address.includes(`${one.city}시`) && simplify(one.name) === simplify(title)) || null;

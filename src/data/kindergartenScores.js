// 순천 · 여수 · 광양 강아지 유치원의 온라인 후기 AI 점수
// posts   : 광고 · 업체가 쓴 글 · 다른 가게 글 · 중복 글을 뺀 실제 후기 글 수
// average : AI가 문장마다 매긴 1~5점을 글마다 평균 내고, 그 글 점수들을 다시 평균 낸 값 (후기가 없으면 null)
//           2026-12-28 분석: 문장 6,020개 중 평가가 담긴 2,515개 사용 (문장판정_전체.csv)
// kind    : 기본 업종 (바르개맛있개는 수제간식 가게라서 용품샵)
// 이름 · 업종 · 주소 · 좌표 · 링크는 네이버 지역 검색에서 확인했습니다. (2026-12-24)
const SCORES = [
  { city: '순천', name: '바르개맛있개', kind: 'shop', category: '', posts: 23, average: 4.34, address: '순천시 왕궁길 82 1층', lat: 34.9573817, lng: 127.5327381, link: 'https://www.instagram.com/bargae_pet' },
  { city: '순천', name: '개털깎는마리오', kind: 'kindergarten', category: '반려동물미용', posts: 17, average: 4.30, address: '순천시 해룡면 삼동길 2-13', lat: 34.9447205, lng: 127.5353465, link: '' },
  { city: '순천', name: '견과 하루', kind: 'kindergarten', category: '반려동물미용', posts: 9, average: 4.22, address: '순천시 연향1로 27 1층', lat: 34.9450194, lng: 127.5172795, link: 'https://blog.naver.com/daywithpuppy/223916407111' },
  { city: '순천', name: '독앤트리 애견유치원&애견카페', kind: 'kindergarten', category: '', posts: 28, average: 3.98, address: '순천시 해룡면 선창길 45', lat: 34.9327960, lng: 127.5688208, link: 'https://dogntree.com/' },
  { city: '순천', name: '비마인독', kind: 'kindergarten', category: '반려동물미용', posts: 4, average: 4.50, address: '순천시 조례못등2길 11-4 1층', lat: 34.9514065, lng: 127.5295688, link: 'http://instagram.com/bemine_dog' },
  { city: '순천', name: '멍텔스컴바인 & 묭실묭실', kind: 'kindergarten', category: '반려동물미용', posts: 7, average: 4.40, address: '순천시 대석길 26 2층', lat: 34.9456140, lng: 127.5250678, link: 'https://www.instagram.com/myongsilx2' },
  { city: '순천', name: '하이댕스', kind: 'kindergarten', category: '', posts: 4, average: 4.09, address: '순천시 남신월1길 8-26', lat: 34.9550952, lng: 127.5202329, link: 'https://www.instagram.com/hi_daengs__' },
  { city: '순천', name: '서당개', kind: 'kindergarten', category: '반려동물호텔', posts: 4, average: 3.93, address: '순천시 연향번영8길 22 2층', lat: 34.9500412, lng: 127.5162191, link: 'https://pf.kakao.com/_sbpLG' },
  { city: '순천', name: '피카부', kind: 'kindergarten', category: '반려동물호텔', posts: 2, average: 4.00, address: '순천시 왕궁2길 69 1층', lat: 34.9548543, lng: 127.5337601, link: 'https://blog.naver.com/jdain100' },
  { city: '순천', name: '뷰티몽&플레이몽', kind: 'kindergarten', category: '반려동물미용', posts: 2, average: 3.48, address: '순천시 비봉2길 9 3층', lat: 34.9719463, lng: 127.5208742, link: 'https://www.instagram.com/beauty._.mong' },
  { city: '순천', name: '강세구', kind: 'kindergarten', category: '반려동물미용', posts: 1, average: 5.00, address: '순천시 남산로 55-1 1층', lat: 34.9397540, lng: 127.4946542, link: 'https://www.instagram.com/kangsegoo_' },
  { city: '순천', name: '뽀송댕댕', kind: 'kindergarten', category: '반려동물미용', posts: 0, average: null, address: '순천시 풍덕새길 69-8 1층 2호', lat: 34.9389197, lng: 127.4943930, link: 'https://www.instagram.com/posong_dog_' },
  { city: '여수', name: '포근하개', kind: 'kindergarten', category: '반려동물호텔', posts: 28, average: 4.07, address: '여수시 장성1길 26 1층', lat: 34.7546891, lng: 127.6544440, link: 'https://pogeunhagae-4597.app-vision.org' },
  { city: '여수', name: '소소하개 애견유치원 애견호텔', kind: 'kindergarten', category: '반려동물호텔', posts: 12, average: 4.53, address: '여수시 선소로 51 4층', lat: 34.7574363, lng: 127.6665770, link: 'https://www.instagram.com/sosohadog_official' },
  { city: '여수', name: '땡큐멍냥', kind: 'kindergarten', category: '반려동물미용', posts: 0, average: null, address: '여수시 소호로 471 2층', lat: 34.7448640, lng: 127.6524240, link: 'https://www.instagram.com/thanks_petsalon' },
  { city: '여수', name: '스토리멍 여수애견호텔 애견유치원', kind: 'kindergarten', category: '반려동물호텔', posts: 29, average: 4.39, address: '여수시 덕양로 145-33 2층', lat: 34.7723761, lng: 127.6355523, link: 'https://blog.naver.com/p2love2' },
  { city: '여수', name: '포포퍼피', kind: 'kindergarten', category: '', posts: 0, average: null, address: '여수시 신월로 686-18 1층', lat: 34.7313464, lng: 127.7188269, link: 'https://blog.naver.com/fofopuppy' },
  { city: '여수', name: '채널독', kind: 'kindergarten', category: '반려동물미용', posts: 3, average: 4.22, address: '여수시 신월로 652 2층', lat: 34.7294282, lng: 127.7162302, link: '' },
  { city: '여수', name: '퍼피케어유치원& 호텔&주말놀이방', kind: 'kindergarten', category: '반려동물호텔', posts: 12, average: 4.50, address: '여수시 여문문화길 51 상가 2층', lat: 34.7522479, lng: 127.7023346, link: 'https://blog.naver.com/puppycare_' },
  { city: '여수', name: '멍냥멍냥', kind: 'kindergarten', category: '반려동물미용', posts: 1, average: 3.86, address: '여수시 미평로 24', lat: 34.7653814, lng: 127.7076013, link: 'https://blog.naver.com/mnmn_76' },
  { city: '여수', name: '삼멍삼냥', kind: 'kindergarten', category: '반려동물호텔', posts: 1, average: 4.13, address: '여수시 만성로 30 2층', lat: 34.7693309, lng: 127.6991451, link: 'https://www.instagram.com/3mung3nyang' },
  { city: '여수', name: '룰루랄라네', kind: 'kindergarten', category: '반려동물호텔', posts: 2, average: 3.98, address: '여수시 새터로 83 2층', lat: 34.7633155, lng: 127.6752371, link: '' },
  { city: '여수', name: '꼬숩', kind: 'kindergarten', category: '반려동물미용', posts: 0, average: null, address: '여수시 신기북6길 10 1층', lat: 34.7629410, lng: 127.6737502, link: 'https://www.instagram.com/kkosup/' },
  { city: '광양', name: '오늘도신나개', kind: 'kindergarten', category: '반려동물호텔', posts: 1, average: 4.30, address: '광양시 광양읍 대림1길 16 2호', lat: 34.9680560, lng: 127.5645692, link: 'https://www.instagram.com/sinnagaeplay' },
  { city: '광양', name: '댕스히얼', kind: 'kindergarten', category: '반려동물호텔', posts: 6, average: 4.52, address: '광양시 구마4길 23 2층', lat: 34.9476117, lng: 127.6891061, link: 'https://www.instagram.com/daengs_here' },
  { city: '광양', name: '멍멍아이리온', kind: 'kindergarten', category: '반려동물호텔', posts: 7, average: 3.99, address: '광양시 용장길 207', lat: 34.9435369, lng: 127.6585243, link: '' },
  { city: '광양', name: '안녕멍멍아', kind: 'kindergarten', category: '반려동물호텔', posts: 10, average: 4.29, address: '광양시 광양읍 서천1길 22-13 1층', lat: 34.9697180, lng: 127.5793550, link: 'http://pf.kakao.com/_xohyxlC' },
  { city: '광양', name: '댕댕살롱', kind: 'kindergarten', category: '반려동물미용', posts: 1, average: 4.28, address: '광양시 눈소5길 35-8', lat: 34.9378794, lng: 127.7098360, link: 'https://www.instagram.com/deng_salon' },
  { city: '광양', name: '스프링 댕댕', kind: 'kindergarten', category: '반려동물미용', posts: 4, average: 4.38, address: '광양시 광양읍 매천로 736 1층', lat: 34.9785323, lng: 127.5771298, link: 'https://www.instagram.com/spring__daengdaeng' },
  { city: '광양', name: '멍멍왈왈', kind: 'kindergarten', category: '반려동물미용', posts: 6, average: 3.97, address: '광양시 광양읍 서평2길 2 2층', lat: 34.9763937, lng: 127.5753470, link: 'https://www.instagram.com/meongwal08' }
];

const BASE_SCORE = 4.24; // 전체 후기 글의 평균 점수. 후기가 적은 곳은 이 점수 쪽으로 보정합니다.
const BASE_COUNT = 3; // 보정하는 힘 (후기 3개만큼)
const MIN_POSTS = 3; // 후기 글이 이보다 적으면 점수를 표시하지 않음
const MAX_ONLINE = 10; // 온라인 후기는 많아도 10명분까지만 추천순에 반영

const withScore = SCORES.map((one) => ({
  ...one,
  enough: one.posts >= MIN_POSTS && one.average !== null,
  score: one.average === null ? null : (one.posts * one.average + BASE_COUNT * BASE_SCORE) / (one.posts + BASE_COUNT)
}));

const simplify = (text = '') => text.replace(/[^0-9a-z가-힣]/gi, '').toLowerCase();

// 지역 이름('전남 순천시' 등)에 해당하는 유치원 목록
export const scoresInArea = (areaName = '') => withScore.filter((one) => areaName.includes(`${one.city}시`));

// 네이버 검색 결과와 이름 · 지역이 같은 유치원의 점수 (없으면 null)
export const findScore = (title, address = '') =>
  withScore.find((one) => address.includes(`${one.city}시`) && simplify(one.name) === simplify(title)) || null;

// 추천순에만 쓰는 합산 점수: 온라인 후기 AI 점수 + 멍세권 보호자 별점 (보호자 한 명 = 한 표)
// - 온라인 후기는 최대 10명분까지만 넣어서, 별점이 쌓일수록 실제 이용자 의견이 더 중요해집니다.
// - AI 점수가 없는 곳은 보호자 별점이 3개 이상 모여야 순위에 들어갑니다. (한두 명이 순위를 바꾸지 못하게)
// 순위를 매길 수 없으면 null
export function recommendScore(rating, userCount = 0, userAverage = null) {
  const users = userAverage === null ? 0 : userCount;
  if (!rating?.enough && users < MIN_POSTS) return null;
  const base = rating?.enough ? rating.score : BASE_SCORE;
  const weight = BASE_COUNT + (rating?.enough ? Math.min(rating.posts, MAX_ONLINE) : 0);
  return (base * weight + users * (userAverage || 0)) / (weight + users);
}

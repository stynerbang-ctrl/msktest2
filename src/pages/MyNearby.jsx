import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Icon from '../components/Icon';
import ScrollTopButton from '../components/ScrollTopButton';
import { loadNaverMaps, findLocations, getCurrentPosition, reverseGeocode, normalizePlaceCoordinates, distanceInMeters, formatDistance, cleanTitle } from '../lib/naverPlaces';
import { findScore, recommendScore, scoresInArea } from '../data/kindergartenScores';
import { fetchReviewSummary, findRegisteredKindergarten } from '../lib/kindergartenApi';
import ReviewModal, { Stars } from '../components/ReviewModal';

const CATEGORIES = [
  { id: 'all', label: '전체', query: '' },
  { id: 'kindergarten', label: '강아지 유치원', query: '애견 유치원', keywords: ['유치원', '애견학교', '반려견교육', '강아지학교'] },
  { id: 'hotel', label: '애견 호텔', query: '애견 호텔', keywords: ['호텔', '애견숙박', '반려견호텔'] },
  { id: 'grooming', label: '애견 미용실', query: '애견 미용', keywords: ['미용', '애견미용', '반려견미용'] },
  { id: 'shop', label: '반려동물 용품샵', query: '반려동물 용품', keywords: ['용품', '펫샵', '애견용품', '반려동물용품'] },
  { id: 'hospital', label: '동물병원', query: '동물병원', keywords: ['동물병원', '동물의료', '수의'] }
];

// 업체 하나가 여러 업종에 들어갈 수 있도록 업종 목록을 구합니다.
// ① 그 업종으로 검색했을 때 나왔거나 ② 업체 이름·네이버 업종에 keywords가 들어 있으면 포함
function findCategories(place, foundIds) {
  const text = `${place.title} ${place.naverCategory}`.replace(/\s/g, '');
  return CATEGORIES.filter(
    (item) => item.id !== 'all' && (foundIds.includes(item.id) || item.keywords.some((word) => text.includes(word)))
  );
}

// 추천순: 합산 점수 높은 순 → 점수 없는 곳 (같으면 가까운 순)
function compareRecommend(a, b) {
  return (b.recommend ?? -1) - (a.recommend ?? -1) || a.distance - b.distance;
}

// 위치를 알 수 없을 때 처음 보여줄 곳 (순천시청)
const DEFAULT_PLACE = { name: '순천시청', lat: 34.9504353, lng: 127.4884368 };

const escapeHtml = (text) => text.replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);

// 지도 마커: 평소에는 번호만, 누른 업체는 번호 위에 이름 말풍선을 붙입니다.
function markerHtml(number, title, selected) {
  const color = selected ? '#78350F' : '#03C75A';
  const balloon = `<div style="position:absolute;left:50%;bottom:calc(100% + 9px);transform:translateX(-50%);filter:drop-shadow(0 2px 4px #0005);pointer-events:none">
    <div style="max-width:230px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;background:white;color:#78350F;border:2px solid #78350F;border-radius:12px;padding:6px 11px;font-size:14px;font-weight:800">${escapeHtml(title)}</div>
    <div style="position:absolute;left:50%;top:calc(100% - 7px);width:10px;height:10px;background:white;border:solid #78350F;border-width:0 2px 2px 0;transform:translateX(-50%) rotate(45deg)"></div>
  </div>`;
  return `<div style="position:relative">${selected ? balloon : ''}<div style="background:${color};color:white;border:2px solid white;border-radius:18px;padding:5px 8px;font-size:14px;font-weight:800;white-space:nowrap;box-shadow:0 2px 5px #0003">${number}</div></div>`;
}

export default function MyNearby({ userAddress, showToast }) {
  const mapElement = useRef(null);
  const mapObject = useRef(null);
  const markers = useRef([]);
  const userMarker = useRef(null);
  const expectedCenter = useRef(null); // 버튼·검색으로 옮긴 지도 중심 (손으로 끈 것과 구분)
  const searchId = useRef(0); // 늦게 온 이전 검색 결과 무시용
  const lastSearch = useRef(null); // 다시 검색하기용
  const addressRef = useRef(userAddress);
  addressRef.current = userAddress;

  const [naverReady, setNaverReady] = useState(false);
  const [currentPosition, setCurrentPosition] = useState(null);
  const [origin, setOrigin] = useState(null); // 목록의 거리를 잰 기준 { name, lat, lng }
  const [areaName, setAreaName] = useState('');
  const [keyword, setKeyword] = useState('');
  const [candidates, setCandidates] = useState([]); // 검색한 이름의 장소가 여러 곳일 때 고를 목록
  const [finding, setFinding] = useState(false);
  const [notice, setNotice] = useState('');
  const [places, setPlaces] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]); // 선택한 업종들 (비어 있으면 전체)
  const [sortBy, setSortBy] = useState('distance');
  const [loading, setLoading] = useState(false);
  const [mapMoved, setMapMoved] = useState(false);
  const [error, setError] = useState('');
  const [selectedPlace, setSelectedPlace] = useState(null);
  const [registered, setRegistered] = useState([]); // 멍세권에 등록된 유치원 + 후기 평균
  const [reviewTarget, setReviewTarget] = useState(null);

  // 후기 평균은 실패해도 지도 · 목록은 그대로 쓸 수 있게 조용히 처리
  const loadRegistered = useCallback(() => {
    fetchReviewSummary().then((data) => setRegistered(data.items || [])).catch(() => setRegistered([]));
  }, []);
  useEffect(() => {
    loadRegistered();
  }, [loadRegistered]);

  // 지도를 코드로 옮길 때는 항상 이 함수를 사용 ('현재 지도에서 다시 검색' 버튼이 뜨지 않게)
  const moveMap = useCallback((point, zoom) => {
    if (!mapObject.current) return;
    expectedCenter.current = point;
    const position = new window.naver.maps.LatLng(point.lat, point.lng);
    if (zoom) {
      mapObject.current.setCenter(position);
      mapObject.current.setZoom(zoom);
    } else {
      mapObject.current.panTo(position);
    }
    setMapMoved(false);
  }, []);

  // center: { name, lat, lng } 이 위치를 기준으로 시설을 찾고 거리를 잽니다.
  const searchPlaces = useCallback(async (center, naver) => {
    const id = ++searchId.current;
    lastSearch.current = center;
    setLoading(true);
    setError('');
    try {
      const area = await reverseGeocode(naver, center);
      const fallbackArea = center.name === '내 위치' ? (addressRef.current || '').split(' ').slice(0, 2).join(' ') : '';
      const searchArea = area || fallbackArea;
      if (!searchArea) throw new Error('이 위치의 지역 이름을 확인하지 못했습니다. 다른 지역을 검색해 주세요.');
      if (id !== searchId.current) return;
      setAreaName(searchArea);

      const categoriesToSearch = CATEGORIES.filter((item) => item.id !== 'all');
      const responses = await Promise.all(categoriesToSearch.map(async (item) => {
        const query = `${searchArea} ${item.query}`;
        const response = await fetch(`/api/local?query=${encodeURIComponent(query)}`);
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || `${item.label} 검색에 실패했습니다.`);
        return { category: item, items: data.items || [] };
      }));

      if (id !== searchId.current) return;
      const collected = [];
      responses.forEach(({ category: item, items }) => {
        items.forEach((place) => {
          const coordinates = normalizePlaceCoordinates(place.mapx, place.mapy);
          if (!coordinates) {
            console.warn('[내 주변] 좌표 형식을 확인할 수 없어 제외한 시설:', {
              title: place.title,
              mapx: place.mapx,
              mapy: place.mapy
            });
            return;
          }
          const { lat, lng } = coordinates;
          const title = cleanTitle(place.title);
          const address = place.roadAddress || place.address || '';
          // 다른 업종 검색에서 이미 나온 업체면 새로 넣지 않고 업종만 추가
          const saved = collected.find((one) => one.title === title && one.address === address);
          if (saved) {
            if (!saved.foundIds.includes(item.id)) saved.foundIds.push(item.id);
            return;
          }
          collected.push({
            id: `${title}-${address}`,
            title,
            foundIds: [item.id],
            naverCategory: cleanTitle(place.category),
            address,
            link: place.link,
            lat,
            lng,
            distance: distanceInMeters(center, { lat, lng }),
            rating: findScore(title, address)
          });
        });
      });

      // 네이버는 업종마다 5곳까지만 주므로, 점수가 있는데 빠진 유치원을 추가
      scoresInArea(searchArea).forEach((one) => {
        const saved = collected.find((place) => place.rating === one);
        if (saved) {
          if (!saved.foundIds.includes(one.kind)) saved.foundIds.push(one.kind);
          return;
        }
        collected.push({
          id: `${one.name}-${one.address}`,
          title: one.name,
          foundIds: [one.kind],
          naverCategory: one.category,
          address: one.address,
          link: one.link,
          lat: one.lat,
          lng: one.lng,
          distance: distanceInMeters(center, one),
          rating: one
        });
      });

      const withCategories = collected.map((place) => {
        const found = findCategories(place, place.foundIds);
        return { ...place, categoryIds: found.map((c) => c.id), categoryLabel: found.map((c) => c.label).join(' · ') };
      });
      setPlaces(withCategories.sort((a, b) => a.distance - b.distance));
      setOrigin(center);
      setSelectedPlace(null);
      if (!collected.length) setError(`${searchArea} 주변에서 검색된 시설이 없습니다. 다른 지역이나 검색어로 다시 시도해 주세요.`);
    } catch (searchError) {
      if (id !== searchId.current) return;
      setError(searchError.message || '시설을 불러오지 못했습니다.');
      setPlaces([]);
    } finally {
      if (id === searchId.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function initialize() {
      try {
        const naver = await loadNaverMaps();
        if (cancelled || !mapElement.current) return;
        setNaverReady(true);

        // 위치 권한이 없으면 가입할 때 쓴 주소(없으면 순천시청)부터 보여 줍니다.
        let position = null;
        let start = null;
        try {
          position = await getCurrentPosition();
          start = { name: '내 위치', ...position };
        } catch {
          const home = (addressRef.current || '').split(' ').slice(0, 2).join(' ');
          const found = home ? await findLocations(home).catch(() => []) : [];
          start = found[0] || DEFAULT_PLACE;
          if (!cancelled) setNotice(`내 위치를 확인할 수 없어 ${start.name} 기준으로 보여 드려요. 위에서 다른 지역을 검색할 수 있어요.`);
        }
        if (cancelled) return;
        setCurrentPosition(position);
        expectedCenter.current = start;

        const map = new naver.maps.Map(mapElement.current, {
          center: new naver.maps.LatLng(start.lat, start.lng),
          zoom: position ? 15 : 13,
          minZoom: 7,
          zoomControl: true,
          zoomControlOptions: { position: naver.maps.Position.TOP_RIGHT }
        });
        mapObject.current = map;

        // 손으로 지도를 200m 넘게 옮겼을 때만 '현재 지도에서 다시 검색' 표시
        naver.maps.Event.addListener(map, 'idle', () => {
          const center = map.getCenter();
          setMapMoved(distanceInMeters(expectedCenter.current, { lat: center.lat(), lng: center.lng() }) > 200);
        });

        await searchPlaces(start, naver);
      } catch (initialError) {
        if (!cancelled) setError(initialError.message || '지도 초기화에 실패했습니다.');
      }
    }

    initialize();
    return () => { cancelled = true; };
  }, [searchPlaces]);

  // 선택한 업종 중 하나라도 해당하는 업체만 표시 (목록과 지도 번호가 같은 순서를 씁니다)
  const visiblePlaces = useMemo(() => {
    const filtered = places
      .filter((place) => selectedIds.length === 0 || place.categoryIds.some((id) => selectedIds.includes(id)))
      .map((place) => {
        const member = findRegisteredKindergarten(place, registered); // 멍세권 등록 유치원이면 보호자 별점
        return { ...place, member, recommend: recommendScore(place.rating, member?.count, member?.average) };
      });
    return filtered.sort((a, b) => sortBy === 'recommend' ? compareRecommend(a, b) : a.distance - b.distance);
  }, [places, selectedIds, sortBy, registered]);

  // 내 위치 표시 (파란 점)
  useEffect(() => {
    if (!currentPosition || !mapObject.current) return;
    const position = new window.naver.maps.LatLng(currentPosition.lat, currentPosition.lng);
    if (userMarker.current) {
      userMarker.current.setPosition(position);
      return;
    }
    userMarker.current = new window.naver.maps.Marker({
      position,
      map: mapObject.current,
      title: '내 현재 위치',
      icon: {
        content: '<div style="width:20px;height:20px;border:4px solid white;border-radius:50%;background:#2878ff;box-shadow:0 1px 6px #777"></div>',
        anchor: new window.naver.maps.Point(10, 10)
      },
      zIndex: 100
    });
  }, [currentPosition, places]);

  // 시설 마커: 누른 업체만 이름 말풍선 표시
  useEffect(() => {
    if (!naverReady || !mapObject.current || !window.naver?.maps) return;
    markers.current.forEach((marker) => marker.setMap(null));
    markers.current = visiblePlaces.map((place, index) => {
      const selected = place.id === selectedPlace?.id;
      const marker = new window.naver.maps.Marker({
        position: new window.naver.maps.LatLng(place.lat, place.lng),
        map: mapObject.current,
        title: place.title,
        icon: {
          content: markerHtml(index + 1, place.title, selected),
          anchor: new window.naver.maps.Point(13, 13)
        },
        zIndex: selected ? 200 : 1
      });
      window.naver.maps.Event.addListener(marker, 'click', () => {
        // 이름이 보이는 마커를 한 번 더 누르면 말풍선 닫기
        setSelectedPlace(selected ? null : place);
        if (!selected) moveMap(place);
      });
      return marker;
    });
  }, [visiblePlaces, selectedPlace, naverReady, moveMap]);

  // 업종 버튼: 누를 때마다 선택/해제, '전체'는 선택을 모두 지움
  const toggleCategory = (id) => {
    if (id === 'all') setSelectedIds([]);
    else setSelectedIds((prev) => (prev.includes(id) ? prev.filter((one) => one !== id) : [...prev, id]));
  };

  // 내 위치로: 다른 지역을 보고 있었다면 목록도 내 주변으로 다시 검색
  const moveToCurrentLocation = async () => {
    if (!mapObject.current) return;
    let position = currentPosition;
    if (!position) {
      try {
        position = await getCurrentPosition();
        setCurrentPosition(position);
      } catch (positionError) {
        showToast(positionError.message);
        return;
      }
    }
    setNotice('');
    setKeyword('');
    setCandidates([]);
    moveMap(position, 15);
    if (origin?.name !== '내 위치' || lastSearch.current !== origin) await searchPlaces({ name: '내 위치', ...position }, window.naver);
  };

  const searchMapCenter = async () => {
    if (!mapObject.current || !window.naver?.maps) return;
    const center = mapObject.current.getCenter();
    const point = { name: '지도 중심', lat: center.lat(), lng: center.lng() };
    expectedCenter.current = point;
    setMapMoved(false);
    await searchPlaces(point, window.naver);
  };

  // 검색한 곳으로 이동해서 그 주변 시설 찾기
  const goToLocation = (location) => {
    setCandidates([]);
    setNotice('');
    setKeyword(location.name);
    moveMap(location, location.isRegion ? 13 : 15);
    searchPlaces(location, window.naver);
  };

  const handleSearch = async (e) => {
    e.preventDefault();
    if (finding) return;
    const text = keyword.trim();
    if (text.length < 2) {
      showToast('지역이나 장소 이름을 두 글자 이상 입력해 주세요.');
      return;
    }
    if (!mapObject.current) {
      showToast('지도를 불러오는 중이에요. 잠시 후 다시 검색해 주세요.');
      return;
    }
    e.target.querySelector('input')?.blur(); // 휴대폰 키보드 닫기
    setFinding(true);
    setCandidates([]);
    try {
      const found = await findLocations(text, areaName.split(' ').pop());
      if (found.length === 0) showToast(`'${text}' 검색 결과가 없습니다. 지역 이름을 확인해 주세요.`);
      else if (found.length === 1) goToLocation(found[0]);
      else setCandidates(found);
    } catch (findError) {
      showToast(findError.message);
    } finally {
      setFinding(false);
    }
  };

  // 목록에서 업체를 누르면 지도가 보이게 맨 위로 올라가고, 그 업체 이름을 말풍선으로 표시
  const selectPlace = (place) => {
    setSelectedPlace(place);
    moveMap(place);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const cityName = areaName.split(' ').pop();
  const distanceGuide = !origin || origin.name === '내 위치' ? '내 위치에서 잰 직선거리' : `${origin.isRegion ? origin.name.split(' ').pop() : origin.name}에서 잰 직선거리`;

  return (
    <div className="pb-24 bg-[#F8FAF8] min-h-screen">
      {/* 지역 검색창 */}
      <div className="relative px-4 pt-3 bg-white">
        <form onSubmit={handleSearch} role="search" className="flex items-center gap-2 pl-3.5 pr-1.5 h-12 rounded-2xl border-2 border-gray-200 focus-within:border-[#03C75A] bg-white">
          <Icon name="search" className="w-5 h-5 shrink-0 text-[#03C75A]" />
          <input
            type="text"
            enterKeyHint="search"
            aria-label="지역 검색"
            value={keyword}
            maxLength={40}
            onFocus={(e) => e.target.select()}
            onChange={(e) => { setKeyword(e.target.value); setCandidates([]); }}
            placeholder="지역, 동네, 역 이름 검색"
            className="flex-1 min-w-0 text-[16px] outline-none bg-transparent"
          />
          <button type="submit" disabled={finding} className="shrink-0 px-3.5 h-9 rounded-xl bg-[#03C75A] text-white text-[14px] font-extrabold disabled:opacity-60">
            {finding ? '찾는 중' : '검색'}
          </button>
        </form>
        {candidates.length > 0 && (
          <div className="absolute left-4 right-4 top-[66px] z-20 bg-white rounded-2xl shadow-xl border border-gray-100 overflow-hidden">
            <div className="flex items-center justify-between pl-4 pr-2 pt-2 text-[13px] text-gray-500">
              <span>어느 곳을 볼까요?</span>
              <button type="button" onClick={() => setCandidates([])} className="px-2 py-1 font-bold">닫기</button>
            </div>
            {candidates.map((one) => (
              <button key={`${one.name}-${one.address}`} type="button" onClick={() => goToLocation(one)} className="block w-full text-left px-4 py-2.5 border-t border-gray-50 active:bg-gray-50">
                <span className="block text-xs font-extrabold text-gray-900 truncate">{one.name}</span>
                {one.address && <span className="block text-[13px] text-gray-500 truncate">{one.address}</span>}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="px-4 py-3 bg-white border-b border-gray-100 flex gap-2 overflow-x-auto no-scrollbar">
        {CATEGORIES.map((item) => {
          const active = item.id === 'all' ? selectedIds.length === 0 : selectedIds.includes(item.id);
          return (
            <button key={item.id} type="button" aria-pressed={active} onClick={() => toggleCategory(item.id)} className={`px-3 py-2 rounded-full text-xs font-extrabold shrink-0 ${active ? 'bg-[#03C75A] text-white' : 'bg-gray-100 text-gray-600'}`}>
              {item.label}
            </button>
          );
        })}
      </div>

      <div className="relative h-[340px] bg-[#E9F2E6] border-b border-gray-200">
        <div ref={mapElement} className="w-full h-full isolate" /> {/* isolate: 마커가 창 위로 올라오지 않게 */}
        {!naverReady && !error && <div className="absolute inset-0 flex items-center justify-center text-sm text-gray-600">네이버 지도를 불러오는 중...</div>}
        {mapMoved && (
          <button onClick={searchMapCenter} disabled={loading} className="absolute top-3 left-1/2 -translate-x-1/2 px-4 py-2.5 rounded-full bg-white text-[#03C75A] font-extrabold text-xs shadow-lg border border-[#03C75A]/30 disabled:opacity-60">
            {loading ? '검색 중...' : '현재 지도에서 다시 검색'}
          </button>
        )}
        <button onClick={moveToCurrentLocation} className="absolute bottom-4 right-4 w-10 h-10 rounded-full bg-white shadow-lg text-blue-600 font-bold" aria-label="현재 위치로 이동">◎</button>
      </div>

      <div className="p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-sm font-extrabold text-gray-900">{cityName && `${cityName} `}주변 시설 <span className="text-[#03C75A]">{visiblePlaces.length}</span>곳</div>
            <div className="text-[13px] text-gray-500 mt-1">{sortBy === 'recommend' ? '온라인 후기 AI 점수와 보호자 별점을 합친 순서' : distanceGuide}</div>
          </div>
          <div className="flex bg-gray-100 p-1 rounded-xl text-[14px] font-extrabold shrink-0">
            <button onClick={() => setSortBy('distance')} className={`px-3 py-2 rounded-lg ${sortBy === 'distance' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500'}`}>거리순</button>
            <button onClick={() => setSortBy('recommend')} className={`px-3 py-2 rounded-lg ${sortBy === 'recommend' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500'}`}>추천순</button>
          </div>
        </div>

        {notice && <div className="bg-amber-50 rounded-2xl p-3 text-[14px] text-amber-900">{notice}</div>}
        {loading && <div className="bg-white rounded-2xl p-5 text-center text-sm text-gray-500">주변 시설을 검색하고 있어요...</div>}
        {!loading && error && <div className="bg-white rounded-2xl p-4 border border-amber-200 text-sm text-gray-600">{error}<button onClick={() => lastSearch.current && searchPlaces(lastSearch.current, window.naver)} className="block mt-3 text-[#03C75A] font-extrabold">다시 검색하기</button></div>}
        {!loading && !error && visiblePlaces.length === 0 && <div className="bg-white rounded-2xl p-5 text-center text-sm text-gray-500">검색된 시설이 없습니다.</div>}

        {!loading && !error && sortBy === 'recommend' && visiblePlaces.length > 0 && !visiblePlaces.some((place) => place.recommend !== null) && (
          <div className="bg-amber-50 rounded-2xl p-3 text-[14px] text-amber-900">이 지역에는 아직 평가가 모인 곳이 없어서 가까운 순서로 보여 드려요.</div>
        )}

        {!loading && visiblePlaces.map((place, index) => (
          <div key={place.id} className={`bg-white rounded-2xl border shadow-sm ${selectedPlace?.id === place.id ? 'border-[#03C75A]' : 'border-gray-100'}`}>
            <button type="button" onClick={() => selectPlace(place)} className="w-full text-left p-4 space-y-2">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-extrabold text-gray-900">{index + 1}. {place.title}</div>
                  <div className="text-[13px] text-[#03C75A] font-bold mt-1">{place.categoryLabel}</div>
                </div>
                <span className="text-xs font-extrabold text-[#03C75A] shrink-0">{formatDistance(place.distance)}</span>
              </div>
              {place.rating && (
                <div className="text-[14px]">
                  {place.rating.enough ? (
                    <>
                      <span className="font-extrabold text-amber-600">★ {place.rating.score.toFixed(1)}</span>
                      <span className="text-gray-500"> 온라인 후기 {place.rating.posts}건 AI 분석</span>
                    </>
                  ) : (
                    <span className="text-gray-500">온라인 후기가 부족해 AI 점수가 없어요</span>
                  )}
                </div>
              )}
              <div className="text-[14px] text-gray-500">{place.address || '주소 정보 없음'}</div>
            </button>
            {(() => {
              const mine = place.member;
              if (!mine) return null;
              return (
                <div className="px-4 pb-3 flex items-center justify-between gap-2">
                  <div className="text-[14px] min-w-0">
                    {mine.count > 0 ? (
                      <>
                        <Stars value={mine.average} />
                        <span className="font-extrabold text-amber-600"> {mine.average.toFixed(1)}</span>
                        <span className="text-gray-500"> 멍세권 후기 {mine.count}개</span>
                      </>
                    ) : (
                      <span className="text-gray-500">멍세권 등록 유치원 · 아직 후기가 없어요</span>
                    )}
                  </div>
                  <button type="button" onClick={() => setReviewTarget(mine)} className="shrink-0 px-3 py-1.5 rounded-lg bg-amber-100 text-[13px] font-extrabold text-amber-800">후기 보기</button>
                </div>
              );
            })()}
            {/* 업체가 네이버에 등록한 홈페이지·블로그·SNS 주소가 있을 때만 표시 */}
            {/^https?:\/\//i.test(place.link || '') && (
              <a href={place.link} target="_blank" rel="noopener noreferrer" className="inline-block px-4 pb-4 text-[14px] font-bold text-blue-600 underline">
                홈페이지 보기
              </a>
            )}
          </div>
        ))}
        {registered.length > 0 && (<p className="text-[13px] leading-relaxed text-gray-400">멍세권 후기 별점은 이 유치원에 가입이 승인된 보호자가 직접 남긴 평가이며, AI 점수와 따로 표시합니다. 추천순에서는 두 가지를 합쳐 계산합니다.</p>)}
        <p className="text-[13px] leading-relaxed text-gray-400">AI 점수는 광고와 업체가 쓴 글을 뺀 온라인 후기를 AI가 분석해 5점 만점으로 계산한 참고용 점수이며, 이용자가 직접 매긴 별점이 아닙니다.</p>
        <p className="text-[13px] leading-relaxed text-gray-400">검색 결과는 네이버 지역 검색 API에 등록된 업체 기준이며, 모든 주변 시설이 표시되는 것은 아닙니다. 거리는 직선거리로 실제 이동 거리와 다를 수 있습니다.</p>
      </div>
      <ScrollTopButton showAfter={400} />
      {reviewTarget && <ReviewModal kindergarten={reviewTarget} onClose={() => setReviewTarget(null)} onChanged={loadRegistered} showToast={showToast} />}
    </div>
  );
}

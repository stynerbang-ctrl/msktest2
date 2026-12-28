import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Icon from '../components/Icon';
import { loadNaverMaps, getCurrentPosition, reverseGeocode, normalizePlaceCoordinates, distanceInMeters, formatDistance, cleanTitle } from '../lib/naverPlaces';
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

export default function MyNearby({ userAddress, showToast }) {
  const mapElement = useRef(null);
  const mapObject = useRef(null);
  const markers = useRef([]);
  const userMarker = useRef(null);
  const firstIdle = useRef(true);
  const selectedPlaceRef = useRef(null);

  const [naverReady, setNaverReady] = useState(false);
  const [currentPosition, setCurrentPosition] = useState(null);
  const [mapCenter, setMapCenter] = useState(null);
  const [areaName, setAreaName] = useState('현재 위치 확인 중');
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

  const searchPlaces = useCallback(async (center, naver) => {
    setLoading(true);
    setError('');
    try {
      const area = await reverseGeocode(naver, center);
      const fallbackArea = (userAddress || '').split(' ').slice(0, 2).join(' ');
      const searchArea = area || fallbackArea;
      if (!searchArea) throw new Error('현재 위치의 지역명을 확인하지 못했습니다. 위치 권한과 지도 API 설정을 확인해 주세요.');
      setAreaName(searchArea);

      const categoriesToSearch = CATEGORIES.filter((item) => item.id !== 'all');
      const responses = await Promise.all(categoriesToSearch.map(async (item) => {
        const query = `${searchArea} ${item.query}`;
        const response = await fetch(`/api/local?query=${encodeURIComponent(query)}`);
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || `${item.label} 검색에 실패했습니다.`);
        return { category: item, items: data.items || [] };
      }));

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
      setMapCenter(center);
      setSelectedPlace(null);
      if (!collected.length) setError(`${searchArea} 주변에서 검색된 시설이 없습니다. 다른 지역이나 검색어로 다시 시도해 주세요.`);
    } catch (searchError) {
      setError(searchError.message || '시설을 불러오지 못했습니다.');
      setPlaces([]);
    } finally {
      setLoading(false);
    }
  }, [userAddress]);

  useEffect(() => {
    let cancelled = false;
    let naverInstance;

    async function initialize() {
      try {
        const naver = await loadNaverMaps();
        if (cancelled || !mapElement.current) return;
        naverInstance = naver;
        setNaverReady(true);

        const position = await getCurrentPosition();
        if (cancelled) return;
        setCurrentPosition(position);
        setMapCenter(position);

        const map = new naver.maps.Map(mapElement.current, {
          center: new naver.maps.LatLng(position.lat, position.lng),
          zoom: 15,
          minZoom: 7,
          zoomControl: true,
          zoomControlOptions: { position: naver.maps.Position.TOP_RIGHT }
        });
        mapObject.current = map;

        userMarker.current = new naver.maps.Marker({
          position: new naver.maps.LatLng(position.lat, position.lng),
          map,
          title: '내 현재 위치',
          icon: {
            content: '<div style="width:20px;height:20px;border:4px solid white;border-radius:50%;background:#2878ff;box-shadow:0 1px 6px #777"></div>',
            anchor: new naver.maps.Point(10, 10)
          },
          zIndex: 100
        });

        naver.maps.Event.addListener(map, 'idle', () => {
          if (firstIdle.current) {
            firstIdle.current = false;
            return;
          }
          setMapMoved(true);
        });

        await searchPlaces(position, naver);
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

  useEffect(() => {
    if (!naverReady || !mapObject.current || !window.naver?.maps) return;
    markers.current.forEach((marker) => marker.setMap(null));
    markers.current = [];

    visiblePlaces.forEach((place, index) => {
      const marker = new window.naver.maps.Marker({
        position: new window.naver.maps.LatLng(place.lat, place.lng),
        map: mapObject.current,
        title: place.title,
        icon: {
          content: `<div style="background:#03C75A;color:white;border:2px solid white;border-radius:18px;padding:5px 8px;font-size:14px;font-weight:800;white-space:nowrap;box-shadow:0 2px 5px #0003">${index + 1}</div>`,
          anchor: new window.naver.maps.Point(13, 13)
        }
      });
      window.naver.maps.Event.addListener(marker, 'click', () => {
        selectedPlaceRef.current = place;
        setSelectedPlace(place);
      });
      markers.current.push(marker);
    });

    if (userMarker.current) userMarker.current.setMap(mapObject.current);
  }, [visiblePlaces, naverReady]);

  // 업종 버튼: 누를 때마다 선택/해제, '전체'는 선택을 모두 지움
  const toggleCategory = (id) => {
    if (id === 'all') setSelectedIds([]);
    else setSelectedIds((prev) => (prev.includes(id) ? prev.filter((one) => one !== id) : [...prev, id]));
  };

  const moveToCurrentLocation = () => {
    if (!currentPosition || !mapObject.current || !window.naver?.maps) return;
    mapObject.current.setCenter(new window.naver.maps.LatLng(currentPosition.lat, currentPosition.lng));
    mapObject.current.setZoom(15);
    setMapMoved(false);
  };

  const searchMapCenter = async () => {
    if (!mapObject.current || !window.naver?.maps) return;
    const center = mapObject.current.getCenter();
    const point = { lat: center.lat(), lng: center.lng() };
    setMapMoved(false);
    await searchPlaces(point, window.naver);
  };

  const selectPlace = (place) => {
    setSelectedPlace(place);
    if (mapObject.current && window.naver?.maps) {
      mapObject.current.panTo(new window.naver.maps.LatLng(place.lat, place.lng));
    }
  };

  return (
    <div className="pb-24 bg-[#F8FAF8] min-h-screen">
      <div className="px-4 py-3 bg-[#03C75A]/10 border-b border-[#03C75A]/20 flex items-center justify-between gap-2 text-xs">
        <div className="min-w-0">
          <div className="font-extrabold text-gray-800 flex items-center gap-1">
            <Icon name="mapPin" className="w-4 h-4 shrink-0 text-[#03C75A]" />
            <span className="truncate">{areaName}</span>
          </div>
          <div className="text-[13px] text-gray-500 mt-0.5">현재 위치 기준 주변 반려견 시설</div>
        </div>
        <button onClick={moveToCurrentLocation} className="shrink-0 px-3 py-2 rounded-full bg-white text-[#03C75A] font-extrabold shadow-sm">내 위치</button>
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
        <div ref={mapElement} className="w-full h-full" />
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
            <div className="text-sm font-extrabold text-gray-900">주변 시설 <span className="text-[#03C75A]">{visiblePlaces.length}</span>곳</div>
            <div className="text-[13px] text-gray-500 mt-1">{sortBy === 'recommend' ? '온라인 후기 AI 점수와 보호자 별점을 합친 순서' : '현재 위치와 시설 좌표 사이의 직선거리'}</div>
          </div>
          <div className="flex bg-gray-100 p-1 rounded-xl text-[14px] font-extrabold shrink-0">
            <button onClick={() => setSortBy('distance')} className={`px-3 py-2 rounded-lg ${sortBy === 'distance' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500'}`}>거리순</button>
            <button onClick={() => setSortBy('recommend')} className={`px-3 py-2 rounded-lg ${sortBy === 'recommend' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500'}`}>추천순</button>
          </div>
        </div>

        {loading && <div className="bg-white rounded-2xl p-5 text-center text-sm text-gray-500">주변 시설을 검색하고 있어요...</div>}
        {!loading && error && <div className="bg-white rounded-2xl p-4 border border-amber-200 text-sm text-gray-600">{error}<button onClick={() => currentPosition && searchPlaces(currentPosition, window.naver)} className="block mt-3 text-[#03C75A] font-extrabold">다시 검색하기</button></div>}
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
      {reviewTarget && <ReviewModal kindergarten={reviewTarget} onClose={() => setReviewTarget(null)} onChanged={loadRegistered} showToast={showToast} />}
    </div>
  );
}

// 내 유치원 > 그림일기 탭
// 선생님: 사진 1장 + 단어 → AI가 글을 쓰고, 고친 뒤 저장. 그림은 뒤에서 만들어집니다.
// 보호자: 완성된 그림일기 보기 · 저장
import React, { useCallback, useEffect, useRef, useState } from 'react';
import Icon from './Icon';
import WeekTabs from './WeekTabs';
import { fetchPhotos, thisWeekDays, todayString } from '../lib/photoApi';
import {
  deleteDiary,
  downloadDiaryImage,
  fetchDiary,
  fetchDiaryWeek,
  redrawDiary,
  saveDiary,
  wakeDiaryServer,
  writeDiaryText
} from '../lib/diaryApi';

const splitWords = (text) => text.split(',').map((s) => s.trim()).filter(Boolean);
const EMPTY = { photoId: null, words: '', title: '', content: '' };

export default function DiaryTab({ role, dogs, selectedDate, setSelectedDate, showToast }) {
  const isTeacher = role === 'teacher';
  const [dogId, setDogId] = useState(null);
  const [diary, setDiary] = useState(null);
  const [loading, setLoading] = useState(false);
  const [week, setWeek] = useState({ dogId: null, dates: [] }); // 이번 주에 일기가 있는 날
  const [photos, setPhotos] = useState([]); // 선생님: 그날 이 반려견 사진
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [working, setWorking] = useState(''); // '' | write | save | redraw | remove | download
  const [server, setServer] = useState('checking'); // checking | ready | off
  const viewing = useRef(''); // 지금 보고 있는 반려견·날짜 (늦게 온 답 무시용)

  const dog = dogs.find((d) => d.id === dogId);
  const change = (patch) => setForm((prev) => ({ ...prev, ...patch }));

  useEffect(() => {
    if (dogs.length > 0 && !dogs.some((d) => d.id === dogId)) setDogId(dogs[0].id);
  }, [dogs, dogId]);

  // 탭을 열면 쉬고 있던 일기 서버를 미리 깨웁니다.
  useEffect(() => {
    if (!isTeacher) return;
    let cancelled = false;
    wakeDiaryServer()
      .then((d) => !cancelled && setServer(d.ready ? 'ready' : 'off'))
      .catch(() => !cancelled && setServer('off'));
    return () => { cancelled = true; };
  }, [isTeacher]);

  const load = useCallback(async () => {
    const key = `${dogId}/${selectedDate}`;
    const data = await fetchDiary(dogId, selectedDate);
    if (viewing.current === key) setDiary(data.diary);
  }, [dogId, selectedDate]);

  // 이번 주 탭에 표시할 일기 있는 날 (못 불러와도 날짜 이동은 할 수 있음)
  const loadWeek = useCallback(async () => {
    if (!dogId) return;
    try {
      const data = await fetchDiaryWeek(dogId, thisWeekDays()[0].date);
      setWeek({ dogId, dates: data.dates });
    } catch {
      setWeek({ dogId, dates: [] });
    }
  }, [dogId]);
  useEffect(() => {
    loadWeek();
  }, [loadWeek]);

  // 반려견이나 날짜를 바꾸면 처음부터 다시
  useEffect(() => {
    if (!dogId) return;
    const key = `${dogId}/${selectedDate}`;
    viewing.current = key;
    setDiary(null);
    setEditing(false);
    setForm(EMPTY);
    setPhotos([]);
    setLoading(true);
    Promise.all([load(), isTeacher ? fetchPhotos(selectedDate) : null])
      .then(([, list]) => {
        if (viewing.current !== key || !list) return;
        setPhotos(list.items.filter((p) => p.status === 'done' && p.dogId === dogId));
      })
      .catch((err) => viewing.current === key && showToast(err.message))
      .finally(() => viewing.current === key && setLoading(false));
  }, [dogId, selectedDate, isTeacher, load]);

  // 그림을 그리는 동안 3초마다 완성됐는지 확인
  useEffect(() => {
    if (diary?.picture !== 'drawing') return;
    const timer = setInterval(() => load().catch(() => {}), 3000);
    return () => clearInterval(timer);
  }, [diary?.picture, load]);

  const run = async (name, job) => {
    if (working) return;
    setWorking(name);
    try {
      await job();
    } catch (err) {
      showToast(err.message);
    } finally {
      setWorking('');
    }
  };

  const handleWrite = () =>
    run('write', async () => {
      const key = viewing.current;
      const data = await writeDiaryText(dogId, splitWords(form.words));
      setServer('ready');
      if (viewing.current === key) change({ content: data.content });
    });

  const handleSave = () =>
    run('save', async () => {
      const data = await saveDiary({
        dogId,
        date: selectedDate,
        photoId: form.photoId,
        keywords: splitWords(form.words),
        title: form.title,
        content: form.content
      });
      showToast(data.message);
      setEditing(false);
      loadWeek();
      await load();
    });

  const handleRemove = () => {
    if (!window.confirm('이 그림일기를 삭제할까요? 삭제하면 되돌릴 수 없습니다.')) return;
    run('remove', async () => {
      const data = await deleteDiary(dogId, selectedDate);
      showToast(data.message);
      setForm(EMPTY);
      loadWeek();
      await load();
    });
  };

  const handleRedraw = () =>
    run('redraw', async () => {
      const data = await redrawDiary(dogId, selectedDate);
      showToast(data.message);
      await load();
    });

  const handleDownload = () =>
    run('download', async () => {
      const message = await downloadDiaryImage({ ...diary, dogName: dog.name, date: selectedDate });
      if (message) showToast(message);
    });

  const startEdit = () => {
    setForm({
      photoId: diary.photoId,
      words: diary.keywords || '',
      title: diary.title || '',
      content: diary.content
    });
    setEditing(true);
  };

  if (dogs.length === 0) {
    return (
      <div className="bg-white rounded-2xl p-10 text-center text-xs text-gray-400 border border-amber-100">
        {isTeacher ? '승인된 반려견이 생기면 그림일기를 만들 수 있어요.' : '유치원에 등록된 반려견이 없습니다.'}
      </div>
    );
  }

  const showForm = isTeacher && !loading && (!diary || editing);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <input
          type="date"
          aria-label="날짜"
          value={selectedDate}
          max={todayString()}
          onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
          className="px-3 py-1.5 rounded-xl border border-amber-200 bg-white text-xs font-bold"
        />
        {diary?.picture === 'done' && !editing && (
          <button
            onClick={handleDownload}
            disabled={Boolean(working)}
            className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-500 text-white text-xs font-extrabold disabled:opacity-60"
          >
            <Icon name="download" className="w-3.5 h-3.5" />
            <span>{working === 'download' ? '저장 중...' : '일기 저장'}</span>
          </button>
        )}
      </div>

      <WeekTabs
        title="이번 주 그림일기"
        marks={week.dogId === dogId ? Object.fromEntries(week.dates.map((d) => [d, '일기'])) : {}}
        selectedDate={selectedDate}
        onSelect={setSelectedDate}
        disabled={Boolean(working)}
      />

      <div className="flex flex-wrap gap-1.5">
        {dogs.map((d) => (
          <button
            key={d.id}
            onClick={() => setDogId(d.id)}
            disabled={Boolean(working)}
            className={`px-3 py-1 rounded-full text-[14px] font-extrabold border ${
              dogId === d.id ? 'bg-amber-500 text-white border-amber-500' : 'bg-white text-gray-700 border-gray-200'
            }`}
          >
            {d.name}
            {isTeacher && d.owner_nickname && <span className="opacity-70"> ({d.owner_nickname})</span>}
          </button>
        ))}
      </div>

      {loading && (
        <div className="bg-white rounded-2xl p-10 text-center text-xs text-gray-400 border border-amber-100">
          불러오는 중...
        </div>
      )}

      {/* 선생님: 그림일기 만들기 · 수정 */}
      {showForm && (
        <div className="bg-sky-50 border border-sky-200 p-3.5 rounded-2xl space-y-3 text-xs">
          <div className="font-extrabold text-sky-900">
            {editing ? '그림일기 수정' : `${dog?.name || ''}의 그림일기 만들기`}
          </div>

          <div className="space-y-1.5">
            <div className="font-bold text-sky-900">1. 그림으로 바꿀 사진</div>
            {photos.length === 0 ? (
              <div className="text-gray-500 bg-white rounded-xl p-3">
                이 날짜에 {dog?.name}(으)로 분류된 사진이 없어요. 사진 탭에서 먼저 올리고 분류해 주세요.
              </div>
            ) : (
              <div className="grid grid-cols-4 gap-1.5">
                {photos.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => change({ photoId: p.id })}
                    aria-label="사진 선택"
                    aria-pressed={form.photoId === p.id}
                    className={`aspect-square rounded-xl overflow-hidden border-4 ${
                      form.photoId === p.id ? 'border-sky-500' : 'border-transparent'
                    }`}
                  >
                    <img src={p.url} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="diary-words" className="font-bold text-sky-900">2. 오늘의 단어 2~5개 (쉼표로 구분)</label>
            <div className="flex gap-2">
              <input
                id="diary-words"
                type="text"
                value={form.words}
                onChange={(e) => change({ words: e.target.value })}
                placeholder="공놀이, 간식, 친구"
                className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-sky-200 bg-white"
              />
              <button
                onClick={handleWrite}
                disabled={Boolean(working) || splitWords(form.words).length < 2}
                className="px-3 py-2 rounded-xl bg-sky-600 text-white font-extrabold shrink-0 disabled:opacity-50"
              >
                {working === 'write' ? '쓰는 중...' : form.content ? '다시 쓰기' : 'AI 글쓰기'}
              </button>
            </div>
            {server === 'checking' && (
              <div className="text-[14px] text-gray-500">AI 일기 서버를 준비하고 있어요. 처음에는 1~2분 걸릴 수 있어요.</div>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="diary-title" className="font-bold text-sky-900">3. 확인하고 저장</label>
            <input
              id="diary-title"
              type="text"
              value={form.title}
              maxLength={50}
              onChange={(e) => change({ title: e.target.value })}
              placeholder={`제목 (비우면 "${dog?.name || ''}의 하루")`}
              className="w-full px-3 py-2 rounded-xl border border-sky-200 bg-white"
            />
            <textarea
              rows={3}
              aria-label="일기 내용"
              value={form.content}
              maxLength={500}
              onChange={(e) => change({ content: e.target.value })}
              placeholder="AI가 쓴 글이 여기에 나와요. 직접 고칠 수도 있어요."
              className="w-full px-3 py-2 rounded-xl border border-sky-200 bg-white font-handwriting text-xl leading-snug"
            />
          </div>

          <div className="flex gap-2">
            {editing && (
              <button
                onClick={() => setEditing(false)}
                disabled={Boolean(working)}
                className="flex-1 py-2.5 rounded-xl bg-white text-gray-700 border border-gray-200 font-extrabold"
              >
                취소
              </button>
            )}
            <button
              onClick={handleSave}
              disabled={Boolean(working) || !form.photoId || !form.content.trim()}
              className="flex-1 py-2.5 rounded-xl bg-amber-500 text-white font-extrabold disabled:opacity-50"
            >
              {working === 'save' ? '저장 중...' : '저장하고 그림 만들기'}
            </button>
          </div>
        </div>
      )}

      {/* 그림일기 보기 */}
      {!loading && diary && !editing && (
        <div className="bg-[#FFFDF7] p-4 rounded-3xl border-2 border-amber-200 space-y-3">
          <div className="flex justify-between gap-2 text-xs font-bold text-amber-900 border-b border-amber-200 pb-2">
            <span className="shrink-0">{selectedDate}</span>
            <span className="truncate">제목: {diary.title}</span>
          </div>
          {diary.picture === 'done' ? (
            <img
              src={diary.pictureUrl}
              alt={`${dog?.name || ''}의 크레용 그림`}
              className="w-full rounded-2xl border-2 border-amber-300"
            />
          ) : (
            <div role="status" className="h-48 rounded-2xl border-2 border-dashed border-amber-300 bg-white flex items-center justify-center text-center text-xs text-amber-900 p-4">
              {diary.picture === 'drawing'
                ? '크레용으로 그림을 그리고 있어요. 완성되면 여기에 나타나요!'
                : diary.picture === 'failed'
                  ? isTeacher
                    ? diary.failReason === 'limit'
                      ? '오늘 그릴 수 있는 그림을 모두 그렸어요. 내일 다시 그려 주세요. (글은 저장됐어요)'
                      : `그림을 만들지 못했어요. ${diary.canRedraw ? '그림 다시 그리기를' : '수정을 눌러 다시 저장을'} 해 주세요.`
                    : '그림을 준비하고 있어요.'
                  : '그림이 없는 일기예요.'}
            </div>
          )}
          <p className="font-handwriting text-2xl leading-snug text-gray-800 bg-white p-3.5 rounded-2xl border border-amber-100 whitespace-pre-wrap break-words">
            {diary.content}
          </p>
          {isTeacher && (
            <div className="grid grid-cols-2 gap-2 text-xs font-extrabold">
              {diary.canRedraw && (
                <button disabled={Boolean(working)} onClick={handleRedraw} className="col-span-2 py-2 rounded-xl bg-sky-100 text-sky-900 disabled:opacity-60">
                  {working === 'redraw' ? '다시 그리는 중...' : '그림 다시 그리기'}
                </button>
              )}
              <button disabled={Boolean(working)} onClick={handleRemove} className="py-2 rounded-xl bg-gray-100 text-red-600">
                삭제
              </button>
              <button disabled={Boolean(working)} onClick={startEdit} className="py-2 rounded-xl bg-amber-100 text-amber-900">
                수정
              </button>
            </div>
          )}
        </div>
      )}

      {!loading && !diary && !isTeacher && (
        <div className="bg-white rounded-2xl p-10 text-center text-xs text-gray-400 border border-amber-100">
          선택한 날짜({selectedDate})에 등록된 그림일기가 없습니다.
        </div>
      )}
    </div>
  );
}

import { useLayoutEffect, useRef, useState } from 'react';
import { useWindowVirtualizer } from '@tanstack/react-virtual';

import GuestbookComposer from '@/components/guestbook/GuestbookComposer';
import PostCard from '@/components/guestbook/PostCard';
import { GuestbookFetchingMore, GuestbookLoading } from '@/components/guestbook/GuestbookStatus';
import { useGuestbook, useLoadMoreOnEnd } from '@/components/guestbook/useGuestbook';

/**
 * 목록이 문서 맨 위에서 얼마나 떨어져 있는지(px). 페이지(window) 스크롤 기준 가상화에 필요하다.
 * 공지 배너를 닫거나 글쓰기 창 높이가 바뀌면 달라지므로 레이아웃 변화를 따라 다시 잰다.
 * `isMounted` 가 바뀌면(로딩이 끝나 목록이 생기면) 바로 다시 잰다.
 */
function useDocumentOffsetTop(ref: React.RefObject<HTMLElement>, isMounted: boolean) {
  const [offsetTop, setOffsetTop] = useState(0);

  useLayoutEffect(() => {
    const measure = () => {
      const el = ref.current;
      // body 기준으로 잰다. 채팅창이 열려 body 를 고정(top: -스크롤)해 둔 동안에도 같은 값이 나온다.
      // (window.scrollY 기준이면 그동안 0 이 되어 값이 틀어지고, 닫은 뒤 목록 위치가 어긋난다)
      if (el) setOffsetTop(el.getBoundingClientRect().top - document.body.getBoundingClientRect().top);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(document.body);
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [ref, isMounted]);

  return offsetTop;
}

/** 모바일 방명록: 목록에 높이를 두지 않고 페이지 전체가 스크롤된다. (PC 는 pages/views/Guestbook) */
function MobileGuestbook() {
  const listRef = useRef<HTMLDivElement>(null);
  const { posts, likedIds, handleLike, handleCreate, hasNextPage, isFetchingNextPage, isLoading, fetchNextPage } =
    useGuestbook();
  const scrollMargin = useDocumentOffsetTop(listRef, !isLoading);

  // 페이지 스크롤 기준으로 화면에 보이는 글만 그린다.
  const virtualizer = useWindowVirtualizer({
    count: posts.length,
    estimateSize: () => 110,
    getItemKey: (index) => posts[index].id,
    overscan: 5,
    scrollMargin,
  });
  const virtualItems = virtualizer.getVirtualItems();

  useLoadMoreOnEnd({
    lastRenderedIndex: virtualItems[virtualItems.length - 1]?.index,
    count: posts.length,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  });

  if (isLoading) return <GuestbookLoading />;

  return (
    <div className="flex flex-col space-y-3 p-1">
      <GuestbookComposer onSubmit={handleCreate} />

      <div ref={listRef}>
        <div className="relative w-full" style={{ height: virtualizer.getTotalSize() }}>
          {virtualItems.map((item) => {
            const post = posts[item.index];
            return (
              <div
                key={item.key}
                ref={virtualizer.measureElement}
                data-index={item.index}
                // 간격은 margin 대신 padding (가상 스크롤이 요소 높이로 위치를 계산함)
                className="absolute top-0 left-0 w-full pb-3"
                // item.start 는 문서 기준이라 목록 시작 위치(scrollMargin)를 빼서 목록 안 위치로 바꾼다.
                style={{ transform: `translateY(${item.start - virtualizer.options.scrollMargin}px)` }}
              >
                <PostCard post={post} isLiked={likedIds.has(post.id)} onLike={() => handleLike(post.id)} />
              </div>
            );
          })}
        </div>

        {isFetchingNextPage && <GuestbookFetchingMore />}
      </div>
    </div>
  );
}

export default MobileGuestbook;

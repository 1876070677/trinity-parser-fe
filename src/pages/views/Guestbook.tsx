import { useRef } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';

import GuestbookComposer from '@/components/guestbook/GuestbookComposer';
import PostCard from '@/components/guestbook/PostCard';
import { GuestbookFetchingMore, GuestbookLoading } from '@/components/guestbook/GuestbookStatus';
import { useGuestbook, useLoadMoreOnEnd } from '@/components/guestbook/useGuestbook';

/** PC 방명록: 높이가 고정된 카드 안에서 목록만 스크롤된다. (모바일은 pages/mobile/MobileGuestbook) */
function Guestbook() {
  const scrollRef = useRef<HTMLDivElement>(null);
  const { posts, likedIds, handleLike, handleCreate, hasNextPage, isFetchingNextPage, isLoading, fetchNextPage } =
    useGuestbook();

  // 화면에 보이는 글만 그린다. 글마다 높이가 달라 실제 높이를 재서(measureElement) 위치를 잡는다.
  const virtualizer = useVirtualizer({
    count: posts.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => 110,
    getItemKey: (index) => posts[index].id,
    overscan: 5,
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
    <div className="flex flex-col h-full min-h-0 overflow-hidden space-y-3 p-1 pr-1">
      <GuestbookComposer onSubmit={handleCreate} />

      {/* Guestbook Feed List (Dedicated Inner Scroll, virtualized) */}
      <div ref={scrollRef} className="flex-1 min-h-0 overflow-y-auto pr-1">
        <div className="relative w-full" style={{ height: virtualizer.getTotalSize() }}>
          {virtualItems.map((item) => {
            const post = posts[item.index];
            return (
              <div
                key={item.key}
                ref={virtualizer.measureElement}
                data-index={item.index}
                // 가상 스크롤은 요소 높이로 위치를 계산하므로 간격은 margin(space-y) 대신 padding 으로 준다.
                className="absolute top-0 left-0 w-full pb-3"
                style={{ transform: `translateY(${item.start}px)` }}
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

export default Guestbook;

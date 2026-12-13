import { useEffect, useMemo, useState } from 'react';

import { getLikedPostIds, useCreatePost, useLikePost, usePosts } from '@/reactQuery/guestbookQuery';

/** 끝에서 이 개수 이내의 글이 보이면 다음 페이지를 불러온다. */
const LOAD_MORE_THRESHOLD = 3;

/** PC/모바일 방명록이 함께 쓰는 데이터·동작. 목록을 그리는 방식(가상 스크롤 기준)만 화면별로 다르다. */
export function useGuestbook() {
  const [likedIds, setLikedIds] = useState(getLikedPostIds);

  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isLoading } = usePosts();
  const { mutate: likePost } = useLikePost();
  const { mutate: createPost } = useCreatePost();

  const posts = useMemo(() => data?.pages.flatMap((page) => page.data) ?? [], [data]);

  const handleLike = (id: string) => {
    if (likedIds.has(id)) return;
    likePost(id, {
      onSuccess: () => setLikedIds((prev) => new Set(prev).add(id)),
    });
  };

  const handleCreate = (content: string, onSuccess: () => void) => {
    createPost(content, { onSuccess });
  };

  return { posts, likedIds, handleLike, handleCreate, hasNextPage, isFetchingNextPage, isLoading, fetchNextPage };
}

/** 가상 목록에서 마지막으로 그려진 행이 끝 근처면 다음 페이지를 불러온다. (불러온 뒤에도 끝이 보이면 다시 트리거) */
export function useLoadMoreOnEnd({
  lastRenderedIndex,
  count,
  hasNextPage,
  isFetchingNextPage,
  fetchNextPage,
}: {
  lastRenderedIndex: number | undefined;
  count: number;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  fetchNextPage: () => unknown;
}) {
  useEffect(() => {
    if (lastRenderedIndex === undefined || !hasNextPage || isFetchingNextPage) return;
    if (lastRenderedIndex >= count - 1 - LOAD_MORE_THRESHOLD) fetchNextPage();
  }, [lastRenderedIndex, count, hasNextPage, isFetchingNextPage, fetchNextPage]);
}

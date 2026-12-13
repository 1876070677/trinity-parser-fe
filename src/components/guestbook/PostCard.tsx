import { Heart } from 'lucide-react';

import { ListPostsResponseDto } from '@/common/types/board';
import { cn } from '@/lib/utils';
import { Tooltip, TooltipTrigger, TooltipContent } from '@/components/ui/tooltip';

export type Post = ListPostsResponseDto['data'][number];

export interface PostCardProps {
  post: Post;
  isLiked: boolean;
  onLike: () => void;
}

function PostCard({ post, isLiked, onLike }: PostCardProps) {
  return (
    <div className="bg-sub-background border border-black/[0.04] hover:bg-white rounded-2xl p-4 transition-all duration-200 space-y-2.5 shadow-2xs hover:shadow-xs">
      {/* Header: Avatar, Name, Time */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div
            className={cn(
              "w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 shadow-2xs",
              post.isAdmin
                ? 'bg-gray-900 text-white'
                : 'bg-white text-gray-700 border border-gray-200/60'
            )}
          >
            {post.isAdmin ? '관리' : '학우'}
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-bold text-gray-900">
                {post.isAdmin ? '관리자' : '익명 학우'}
              </span>
              {post.isAdmin && (
                <span className="text-[10px] font-semibold text-gray-900 bg-white px-1.5 py-0.5 rounded border border-gray-200/60 shadow-2xs">
                  Admin
                </span>
              )}
            </div>
            <p className="text-[10px] text-gray-400">
              {new Date(post.createdAt).toLocaleDateString('ko-KR', {
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              })}
            </p>
          </div>
        </div>

        {/* Like Button */}
        <Tooltip>
          <TooltipTrigger
            type="button"
            onClick={onLike}
            aria-pressed={isLiked}
            aria-disabled={isLiked}
            className={cn(
              'flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-white border shadow-2xs transition-all',
              isLiked
                ? 'text-rose-600 border-rose-200 cursor-default'
                : 'text-gray-500 border-gray-200/60 hover:text-rose-600 hover:border-rose-200 cursor-pointer'
            )}
          >
            <Heart
              className={cn(
                'w-3.5 h-3.5 transition-colors',
                isLiked ? 'text-rose-500 fill-rose-500' : 'text-gray-400 hover:text-rose-500'
              )}
            />
            <span className="text-[11px] text-gray-700 font-mono">{post.likes}</span>
          </TooltipTrigger>
          <TooltipContent>{isLiked ? '이미 좋아요한 글입니다' : '좋아요'}</TooltipContent>
        </Tooltip>
      </div>

      {/* Message Body */}
      <p className="text-xs text-gray-800 leading-relaxed break-words whitespace-pre-line font-medium pl-0.5">
        {post.content}
      </p>
    </div>
  );
}

export default PostCard;

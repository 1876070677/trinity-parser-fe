import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { SubjectInfoResponse } from '@/common/types/parsing';

/** 즐겨찾기에는 다시 조회하는 데 필요한 값과 화면에 보여 줄 이름만 남긴다(여석 수치는 매번 새로 받는다). */
export interface FavoriteSubject {
  sujtNo: string;
  classNo: string;
  sbjtKorNm: string;
  sustCd: string;
  addedAt: number;
}

export const favoriteKey = (sujtNo: string, classNo: string) => `${sujtNo}-${classNo}`;

interface FavoriteStore {
  favorites: FavoriteSubject[];
  isFavorite: (sujtNo: string, classNo: string) => boolean;
  toggleFavorite: (subject: SubjectInfoResponse) => void;
  removeFavorite: (sujtNo: string, classNo: string) => void;
}

const same = (a: { sujtNo: string; classNo: string }, sujtNo: string, classNo: string) =>
  a.sujtNo === sujtNo && a.classNo === classNo;

// persist: 브라우저 localStorage 에 저장해 새로고침·재방문 후에도 목록을 유지한다.
export const useFavoriteStore = create<FavoriteStore>()(
  persist(
    (set, get) => ({
      favorites: [],

      isFavorite: (sujtNo, classNo) => get().favorites.some((f) => same(f, sujtNo, classNo)),

      toggleFavorite: (subject) =>
        set((state) => {
          if (state.favorites.some((f) => same(f, subject.sujtNo, subject.classNo))) {
            return { favorites: state.favorites.filter((f) => !same(f, subject.sujtNo, subject.classNo)) };
          }
          const favorite: FavoriteSubject = {
            sujtNo: subject.sujtNo,
            classNo: subject.classNo,
            sbjtKorNm: subject.sbjtKorNm,
            sustCd: subject.sustCd,
            addedAt: Date.now(),
          };
          return { favorites: [...state.favorites, favorite] };
        }),

      removeFavorite: (sujtNo, classNo) =>
        set((state) => ({ favorites: state.favorites.filter((f) => !same(f, sujtNo, classNo)) })),
    }),
    {
      name: 'trinity-favorite-subjects',
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ favorites: state.favorites }),
    }
  )
);

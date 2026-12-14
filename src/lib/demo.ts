// 데모 모드: 트리니티 계정이 없는 사람(과제 채점자 등)도 서비스를 체험할 수 있게 한다.
//
// 켜져 있는 동안에는 계정이 필요한 API 요청을 실제 서버로 보내지 않고, 아래 예시 데이터로 브라우저 안에서 바로 답한다.
// - 각 화면의 API 호출 코드는 그대로 두고 window.fetch 한 곳에서 가로채므로, 데모 때문에 바뀌는 화면 코드가 없다.
// - 방명록 글쓰기·좋아요도 이 브라우저 메모리에만 반영되고 실제 방명록에는 올라가지 않는다.
// - 누구나 볼 수 있는 읽기 전용 정보(About 페이지의 기여자, 누적 이용자 수)는 실제 서버 값을 그대로 쓴다.
// - 실시간 채팅은 실제 사용자들과 이어지므로 데모에서는 보이지 않게 한다(MainLayout).

import { SubjectInfoResponse, CurrentGradeInfo } from '@/common/types/parsing';
import { UserInfo } from '@/common/types/user';

const DEMO_KEY = 'demo-mode';

export const isDemoMode = () => {
  try {
    return localStorage.getItem(DEMO_KEY) === '1';
  } catch {
    return false;
  }
};

export const enterDemoMode = () => {
  localStorage.setItem(DEMO_KEY, '1');
};

export const exitDemoMode = () => {
  localStorage.removeItem(DEMO_KEY);
};

/** 데모에서 조회해 볼 수 있는 과목. 로그인 화면·대시보드 안내에도 그대로 보여 준다. */
export const DEMO_SUBJECTS: Omit<SubjectInfoResponse, 'classNo'>[] = [
  { sujtNo: '03149', sbjtKorNm: '웹프로그래밍', sustCd: '컴퓨터정보공학부', tlsnAplyRcnt: '38', tlsnLmtRcnt: '40', extraCnt: '0' },
  { sujtNo: '03575', sbjtKorNm: '데이터베이스', sustCd: '컴퓨터정보공학부', tlsnAplyRcnt: '45', tlsnLmtRcnt: '45', extraCnt: '2' },
  { sujtNo: '04410', sbjtKorNm: '운영체제', sustCd: '컴퓨터정보공학부', tlsnAplyRcnt: '40', tlsnLmtRcnt: '40', extraCnt: '0' },
  { sujtNo: '01822', sbjtKorNm: '인간학', sustCd: '교양', tlsnAplyRcnt: '52', tlsnLmtRcnt: '60', extraCnt: '0' },
  { sujtNo: '02210', sbjtKorNm: '자료구조', sustCd: '컴퓨터정보공학부', tlsnAplyRcnt: '29', tlsnLmtRcnt: '35', extraCnt: '0' },
];

const DEMO_USER: UserInfo = {
  userNm: '데모 사용자',
  userNo: '000000000',
  campFg: 'M',
  shtmYyyy: '2026',
  SHTM_FG: '20',
  shtm: '20',
  yyyy: '2026',
};

const DEMO_GRADES: CurrentGradeInfo[] = [
  { sbjtNo: '03149', sbjtKorNm: '웹프로그래밍', centesScorAdm: '96', grdAdm: 'A+', details: ['중간고사 28/30', '기말고사 29/30', '과제 30/30'] },
  { sbjtNo: '03575', sbjtKorNm: '데이터베이스', centesScorAdm: '88', grdAdm: 'B+' },
  { sbjtNo: '01822', sbjtKorNm: '인간학', centesScorAdm: '91', grdAdm: 'A0' },
];

interface DemoPost {
  id: string;
  stdNo: string;
  content: string;
  createdAt: string;
  isAdmin: boolean;
  likes: number;
}

const HOUR = 3_600_000;
// 새로고침하면 처음 상태로 돌아간다(데모에서 쓴 글이 남지 않음).
const demoPosts: DemoPost[] = [
  { content: '데모 모드에서 작성한 글은 이 브라우저에만 보이고 실제 방명록에는 올라가지 않습니다.', isAdmin: true },
  { content: '관심 과목에 별을 눌러 두면 다음에 "모두 조회" 한 번으로 여석을 확인할 수 있어요.', isAdmin: false },
  { content: '목표 평점 계산기로 남은 학기 계획 세우기 좋네요.', isAdmin: false },
  { content: '밤에는 다크모드가 눈이 편해요.', isAdmin: false },
  { content: '홈 화면에 설치해서 앱처럼 쓰고 있어요.', isAdmin: false },
].map((post, i) => ({
  ...post,
  id: `demo-${i + 1}`,
  stdNo: '0',
  createdAt: new Date(Date.now() - (i + 1) * HOUR).toISOString(),
  likes: 9 - i * 2,
}));

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const readBody = (init?: RequestInit): Record<string, unknown> => {
  try {
    return typeof init?.body === 'string' ? JSON.parse(init.body) : {};
  } catch {
    return {};
  }
};

/** 데모 응답. null 이면 실제 서버로 보낸다. */
const handleDemoRequest = async (path: string, method: string, init?: RequestInit): Promise<Response | null> => {
  const body = readBody(init);

  switch (path) {
    case '/api/user-info':
      return json({ userInfo: DEMO_USER });

    case '/api/parsing/subjectInfo': {
      // 실제 조회처럼 잠깐 기다린다(새로고침 아이콘이 도는 모습을 볼 수 있게).
      await delay(300);
      const subject = DEMO_SUBJECTS.find((s) => s.sujtNo === String(body.sujtNo ?? '').trim());
      if (!subject) return json({ message: '데모에 없는 과목입니다.' }, 404);
      return json({ subjectInfo: { ...subject, classNo: String(body.classNo ?? '01') } });
    }

    case '/api/parsing/grade':
      await delay(200);
      return json({ grades: DEMO_GRADES });

    case '/api/vl/post': {
      if (method === 'POST') {
        demoPosts.unshift({
          id: `demo-${Date.now()}`,
          stdNo: '0',
          content: String(body.content ?? ''),
          createdAt: new Date().toISOString(),
          isAdmin: false,
          likes: 0,
        });
        return json({ success: true });
      }
      return json({ data: demoPosts, meta: { hasNextPage: false, nextCursor: null } });
    }

    case '/api/vl/like': {
      const post = demoPosts.find((p) => p.id === body.id);
      if (post) post.likes += 1;
      return json({ success: true, likes: post?.likes ?? 0 });
    }

    case '/api/logout':
      return json({ success: true });

    default:
      // 기여자 목록·누적 이용자 수처럼 계정과 무관한 읽기 전용 정보는 실제 서버 값을 쓴다.
      return null;
  }
};

/** 앱 시작 시 한 번 호출한다. 데모가 꺼져 있으면 요청을 건드리지 않는다. */
export const installDemoFetch = () => {
  const realFetch = window.fetch.bind(window);

  window.fetch = async (input, init) => {
    if (!isDemoMode()) return realFetch(input, init);

    const url = new URL(input instanceof Request ? input.url : String(input), window.location.origin);
    if (url.origin !== window.location.origin || !url.pathname.startsWith('/api/')) return realFetch(input, init);

    const method = (init?.method ?? (input instanceof Request ? input.method : 'GET')).toUpperCase();
    const demoResponse = await handleDemoRequest(url.pathname, method, init);
    return demoResponse ?? realFetch(input, init);
  };
};

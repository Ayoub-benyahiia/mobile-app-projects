import { http, HttpResponse } from 'msw';

export const handlers = [
  // If your app was using REST fetch for patterns, we'd mock it like this:
  http.get('*/api/patterns', () => {
    return HttpResponse.json([
      { id: '1', slug: 'jumping-frog', title: 'Jumping Frog', category: 'Animals', difficulty: 'Beginner' }
    ]);
  }),
];

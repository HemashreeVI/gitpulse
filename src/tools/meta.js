export const TOOLS = [
  { id: 'stars', icon: '📈', name: 'Star Chart', tag: 'Animated star history — export a video', color: '#ffd166' },
  { id: 'card', icon: '🪪', name: 'Dev Card', tag: 'Auto-updating card for your README', color: '#a371f7' },
  { id: 'roast', icon: '🔥', name: 'Repo Roast', tag: 'Brutally honest repo review', color: '#ff5e3a' },
  { id: 'followers', icon: '👀', name: 'Follower Watch', tag: 'Who unfollowed you?', color: '#1ed760' },
];
export const go = (path) => { location.hash = `/${path}`; };

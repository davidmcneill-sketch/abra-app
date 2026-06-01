import PostHog from 'posthog-react-native';

export const posthog = new PostHog('phc_wUbWWANk7qWEWV4MZFY8cYkYBeWDR9cZ2Byghr7ZQWqh', {
  host: 'https://us.i.posthog.com',
  captureNativeAppLifecycleEvents: false,
});

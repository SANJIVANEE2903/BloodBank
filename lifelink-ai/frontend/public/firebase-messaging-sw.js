// Firebase Cloud Messaging background push handler (configure Firebase project keys for production push)
self.addEventListener('push', function (event) {
  const data = event.data ? event.data.json() : {};
  const title = data.title || 'LifeLink AI Emergency Alert';
  const options = {
    body: data.body || 'New emergency blood request notification.',
    icon: '/favicon.ico',
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

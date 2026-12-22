// Pass-through worker: no caching. Its fetch handler makes Chrome treat the site as installable.
self.addEventListener('fetch', () => {})

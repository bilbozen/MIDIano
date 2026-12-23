//These names are also used in js/storage/OfflineCache.js
const APP_CACHE = "midiano-app"
const MEDIA_CACHE = "midiano-media"
const MEDIA_HOSTS = ["gleitz.github.io", "bewelge.github.io"]

self.addEventListener("install", () => self.skipWaiting())
self.addEventListener("activate", event =>
	event.waitUntil(self.clients.claim())
)

self.addEventListener("fetch", event => {
	const { request } = event
	if (request.method != "GET") return
	const url = new URL(request.url)
	if (MEDIA_HOSTS.includes(url.host)) {
		event.respondWith(getFromCacheFirst(request))
	} else if (url.origin == self.location.origin) {
		event.respondWith(getFromNetworkFirst(request))
	}
})

/**
 * Sounds and songs never change, so they are only downloaded once.
 */
async function getFromCacheFirst(request) {
	const cache = await caches.open(MEDIA_CACHE)
	const cached = await cache.match(request)
	if (cached) return cached
	const response = await fetch(request)
	if (response.ok) await cache.put(request, response.clone())
	return response
}

/**
 * Uses the newest version of the app while online and the saved one while offline.
 */
async function getFromNetworkFirst(request) {
	const cache = await caches.open(APP_CACHE)
	try {
		const response = await fetch(request)
		if (response.status == 200) await cache.put(request, response.clone())
		return response
	} catch (error) {
		const cached = await cache.match(request, { ignoreSearch: true })
		if (cached) return cached
		throw error
	}
}

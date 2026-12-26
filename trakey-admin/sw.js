self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 await Promise.all((await caches.keys()).filter(k=>k.startsWith('trakey-admin-shell-')).map(k=>caches.delete(k)));
 await self.registration.unregister();
})()));

var C='tv-v1';
self.addEventListener('install',function(){self.skipWaiting()});
self.addEventListener('activate',function(e){e.waitUntil(self.clients.claim())});

// Mídia (pasta /midia/): cache primeiro; responde também pedidos de trecho (Range) dos vídeos
function midia(req){
  return caches.open(C).then(function(ch){
    return ch.match(req.url).then(function(res){
      if(res)return res;
      return fetch(req.url).then(function(r){
        if(r.ok)ch.put(req.url,r.clone());
        return r;
      });
    });
  }).then(function(res){
    var rg=req.headers.get('range');
    if(!rg||res.status!==200)return res;
    return res.arrayBuffer().then(function(buf){
      var m=/bytes=(\d+)-(\d*)/.exec(rg),s=+m[1],e=m[2]?+m[2]:buf.byteLength-1;
      return new Response(buf.slice(s,e+1),{status:206,headers:{
        'Content-Type':res.headers.get('Content-Type')||'video/mp4',
        'Content-Range':'bytes '+s+'-'+e+'/'+buf.byteLength}});
    });
  });
}

self.addEventListener('fetch',function(e){
  var r=e.request,u=new URL(r.url);
  if(r.method!=='GET'||u.origin!==location.origin)return;
  if(u.pathname.indexOf('/midia/')>-1){e.respondWith(midia(r));return}
  var key=u.origin+u.pathname;
  e.respondWith(fetch(r,{cache:'no-store'}).then(function(res){
    var c=res.clone();caches.open(C).then(function(ch){ch.put(key,c)});
    return res;
  }).catch(function(){return caches.match(key)}));
});

// A página envia a lista de mídias em uso: baixa as que faltam e apaga as que saíram da playlist
self.addEventListener('message',function(e){
  var k=e.data&&e.data.keep;if(!k)return;
  e.waitUntil(caches.open(C).then(function(ch){
    return ch.keys().then(function(ks){
      ks.forEach(function(q){if(q.url.indexOf('/midia/')>-1&&k.indexOf(q.url)<0)ch.delete(q)});
      return Promise.all(k.map(function(u){
        return ch.match(u).then(function(h){
          if(!h)return fetch(u).then(function(r){if(r.ok)return ch.put(u,r)}).catch(function(){});
        });
      }));
    });
  }));
});

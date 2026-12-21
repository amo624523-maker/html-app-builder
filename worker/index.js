export default {
 async fetch(request, env) {
  const url = new URL(request.url);
  if (url.pathname === "/api/build" && request.method === "POST") return build(request, env);
  if (url.pathname.startsWith("/api/status/") && request.method === "GET") return status(url.pathname.split("/").pop(), env);
  if (url.pathname.startsWith("/api/download/") && request.method === "GET") return download(url.pathname.split("/").pop(), env);
  if (url.pathname.startsWith("/api/status/") && request.method === "POST") return updateStatus(request, url.pathname.split("/").pop(), env);
  if (url.pathname.startsWith("/api/result/") && request.method === "POST") return saveResult(request, url.pathname.split("/").pop(), env);
  if (url.pathname.startsWith("/internal/site/") && request.method === "GET") return internalObject(url.pathname.split("/").pop(),"site",request,env);
  if (url.pathname.startsWith("/internal/icon/") && request.method === "GET") return internalObject(url.pathname.split("/").pop(),"icon",request,env);
  if (env.ASSETS) return env.ASSETS.fetch(request);
  return new Response("Not found", {status:404});
 }
};
const corsHeaders={"Access-Control-Allow-Origin":"same-origin","X-Content-Type-Options":"nosniff"};
function json(data,status=200){return new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json",...corsHeaders}});}
async function build(request,env){
 if(!env.BUILDS||!env.GITHUB_TOKEN||!env.DOWNLOAD_TOKEN||!env.GITHUB_OWNER||!env.GITHUB_REPO||!env.WORKFLOW_FILE) return json({error:"إعدادات الخادم غير مكتملة."},500);
 const form=await request.formData(),site=form.get("site"),icon=form.get("icon");
 if(!(site instanceof File))return json({error:"لم يتم استلام ملف الموقع."},400);
 if(site.size>20*1024*1024)return json({error:"الحد الأقصى 20 ميغابايت."},413);
 const appName=String(form.get("appName")||"My HTML App").slice(0,40);
 const appId=String(form.get("appId")||"");
 const version=String(form.get("version")||"1.0.0");
 if(!/^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z][a-zA-Z0-9_]*){2,}$/.test(appId))return json({error:"Package ID غير صالح."},400);
 if(!/^\d+\.\d+\.\d+$/.test(version))return json({error:"رقم الإصدار غير صالح."},400);
 const id=crypto.randomUUID().replaceAll("-","");
 const ext=(site.name.toLowerCase().endsWith(".zip"))?".zip":".html";
 await env.BUILDS.put(`${id}/site${ext}`,site.stream(),{httpMetadata:{contentType:site.type||"application/octet-stream"}});
 if(icon instanceof File && icon.size<=5*1024*1024) await env.BUILDS.put(`${id}/icon`,icon.stream(),{httpMetadata:{contentType:icon.type||"image/png"}});
 await env.BUILDS.put(`${id}/status.json`,JSON.stringify({status:"queued",message:"تم استلام الملفات."}));
 const api=`https://api.github.com/repos/${env.GITHUB_OWNER}/${env.GITHUB_REPO}/actions/workflows/${env.WORKFLOW_FILE}/dispatches`;
 const resp=await fetch(api,{method:"POST",headers:{"Authorization":`Bearer ${env.GITHUB_TOKEN}`,"Accept":"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28","Content-Type":"application/json"},body:JSON.stringify({ref:env.GITHUB_BRANCH||"main",inputs:{build_id:id,app_name:appName,app_id:appId,app_version:version}})});
 if(!resp.ok){await env.BUILDS.put(`${id}/status.json`,JSON.stringify({status:"failed",message:"تعذر تشغيل GitHub Actions. تحقق من صلاحية الرمز واسم workflow."}));return json({error:"فشل تشغيل نظام البناء. تحقق من إعداد GitHub Actions."},502);}
 return json({id});
}
async function status(id,env){const o=await env.BUILDS.get(`${id}/status.json`);if(!o)return json({status:"unknown"});return new Response(o.body,{headers:{"Content-Type":"application/json",...corsHeaders}});}
async function authorized(req,env){return req.headers.get("Authorization")==="Bearer "+env.DOWNLOAD_TOKEN;}
async function updateStatus(req,id,env){if(!await authorized(req,env))return json({error:"Unauthorized"},401);const data=await req.json();await env.BUILDS.put(`${id}/status.json`,JSON.stringify(data));return json({ok:true});}
async function saveResult(req,id,env){if(!await authorized(req,env))return json({error:"Unauthorized"},401);const file=await req.arrayBuffer();if(file.byteLength>100*1024*1024)return json({error:"APK too large"},413);await env.BUILDS.put(`${id}/app.apk`,file,{httpMetadata:{contentType:"application/vnd.android.package-archive"}});await env.BUILDS.put(`${id}/status.json`,JSON.stringify({status:"success",message:"APK جاهز للتنزيل."}));return json({ok:true});}
async function download(id,env){const obj=await env.BUILDS.get(`${id}/app.apk`);if(!obj)return json({error:"لم يجهز APK بعد."},404);return new Response(obj.body,{headers:{"Content-Type":"application/vnd.android.package-archive","Content-Disposition":`attachment; filename="app-${id.slice(0,8)}.apk`}});}

async function internalObject(id,kind,req,env){
 if(!await authorized(req,env))return new Response("Unauthorized",{status:401});
 const prefix=`${id}/`;
 const list=await env.BUILDS.list({prefix,limit:10});
 const key=list.objects.find(x=>kind==="icon"?x.key===`${id}/icon`:x.key.startsWith(`${id}/site`))?.key;
 if(!key)return new Response("Not found",{status:404});
 const obj=await env.BUILDS.get(key);return new Response(obj.body);
}

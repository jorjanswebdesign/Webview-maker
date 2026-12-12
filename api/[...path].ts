interface VercelRequest { method?: string; url?: string; body?: unknown; query: Record<string, string | string[] | undefined>; }
interface VercelResponse { status(code:number):VercelResponse; json(body:unknown):VercelResponse; send(body:string):VercelResponse; setHeader(name:string,value:string):void; }
import { randomBytes } from 'node:crypto';
import { AppConfigSchema } from '../src/utils/validation.ts';
const API='https://api.github.com', WORKFLOW='build-apk.yml', MAX_BYTES=58000;
const json=(res:VercelResponse,status:number,body:unknown)=>res.status(status).json(body);
const headers=(token:string)=>({Accept:'application/vnd.github+json',Authorization:`Bearer ${token}`,'X-GitHub-Api-Version':'2022-11-28','Content-Type':'application/json','User-Agent':'webview-maker-vercel'});
function settings(){const token=process.env.GH_TOKEN,repo=process.env.GITHUB_REPO;if(!token||!repo||!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo))throw Error('Configure GH_TOKEN and GITHUB_REPO in Vercel environment variables.');return{token,repo};}
async function get(url:string,token:string){const r=await fetch(url,{headers:headers(token)});if(!r.ok)throw Error(`GitHub API ${r.status}: ${(await r.text()).slice(0,400)}`);return r.json();}
function parse(body:unknown){if(typeof body==='string'){try{return JSON.parse(body)}catch{return null}}return body}
export default async function handler(req:VercelRequest,res:VercelResponse){
 const route=new URL(req.url||'/','https://vercel.invalid').pathname.replace(/^\/api\/?/,'');
 try{
  if(route==='validate'&&req.method==='POST'){const p=AppConfigSchema.safeParse(parse(req.body));if(!p.success)return json(res,400,{valid:false,errors:p.error.issues.map(i=>({path:i.path.join('.'),message:i.message}))});return json(res,200,{valid:true});}
  if(route==='build'&&req.method==='POST'){
   const p=AppConfigSchema.safeParse(parse(req.body));if(!p.success)return json(res,400,{error:'Configuration validation failed.',issues:p.error.issues});
   const cfg={...p.data,githubToken:undefined,keystoreBase64:undefined,keystorePass:undefined,keyPass:undefined};
   const configJson=JSON.stringify(cfg);if(Buffer.byteLength(configJson)>MAX_BYTES)return json(res,413,{error:'Build configuration exceeds GitHub dispatch limit (58 KB). Use a remote URL for large web content.'});
   const {token,repo}=settings(),[owner,name]=repo.split('/'),buildId='build_'+randomBytes(8).toString('hex');
   const r=await fetch(`${API}/repos/${owner}/${name}/actions/workflows/${WORKFLOW}/dispatches`,{method:'POST',headers:headers(token),body:JSON.stringify({ref:process.env.GITHUB_BUILD_REF||'main',inputs:{jobId:buildId,configJson}})});
   if(!r.ok)return json(res,502,{error:`GitHub workflow dispatch failed (${r.status}). Check GH_TOKEN Actions write permission and workflow enablement. ${(await r.text()).slice(0,300)}`});
   return json(res,202,{buildId,status:'queued',provider:'github',message:'Build queued on GitHub Actions.'});
  }
  if(route==='status'&&req.method==='GET'){
   const id=String(req.query.buildId||'');if(!/^build_[a-f0-9]{16}$/.test(id))return json(res,400,{error:'Invalid buildId.'});
   const {token,repo}=settings(),[owner,name]=repo.split('/'),runs=await get(`${API}/repos/${owner}/${name}/actions/workflows/${WORKFLOW}/runs?event=workflow_dispatch&per_page=100`,token);
   const run=(runs.workflow_runs||[]).find((x:any)=>(x.display_title===`APK Build: ${id}`||(x.display_title===`APK Build: ${id}`||(x.display_title===`APK Build: ${id}`||x.name===`APK Build: ${id}`))));if(!run)return json(res,404,{error:'Build run not found yet.'});
   const status=run.status==='completed'?(run.conclusion==='success'?'success':'failed'):(run.status==='in_progress'?'running':'queued');
   const out:any={buildId:id,status,progress:status==='success'?100:status==='failed'?0:status==='running'?55:10,logs:[`GitHub Actions: ${run.status}`,run.conclusion?`Conclusion: ${run.conclusion}`:'Android build in progress.'],timestamp:new Date(run.created_at).getTime(),provider:'github'};
   if(status==='success')out.downloadUrl=`/api/download?buildId=${id}`;if(status==='failed')out.error='GitHub Actions build failed. Inspect the workflow run logs.';return json(res,200,out);
  }
  if(route==='download'&&req.method==='GET'){
   const id=String(req.query.buildId||'');if(!/^build_[a-f0-9]{16}$/.test(id))return res.status(400).send('Invalid buildId.');
   const {token,repo}=settings(),[owner,name]=repo.split('/'),runs=await get(`${API}/repos/${owner}/${name}/actions/workflows/${WORKFLOW}/runs?event=workflow_dispatch&per_page=100`,token);
   const run=(runs.workflow_runs||[]).find((x:any)=>x.name===`APK Build: ${id}`);if(!run||run.status!=='completed'||run.conclusion!=='success')return res.status(404).send('Build artifact not ready.');
   const a=await get(`${API}/repos/${owner}/${name}/actions/runs/${run.id}/artifacts`,token),artifact=(a.artifacts||[]).find((x:any)=>x.name===`app-release-${id}`&&!x.expired);
   if(!artifact)return res.status(404).send('Artifact missing or expired.');
   const d=await fetch(artifact.archive_download_url,{headers:headers(token),redirect:'manual'}),location=d.headers.get('location');
   if(d.status<300||d.status>=400||!location)return res.status(502).send('GitHub artifact download redirect unavailable.');
   res.setHeader('Cache-Control','private, no-store');res.setHeader('Location',location);return res.status(302).send('Redirecting to build artifact.');
  }
  return json(res,404,{error:'API route not found.'});
 }catch(e){console.error('[vercel-api]',e);return json(res,500,{error:e instanceof Error?e.message:'Unexpected API error.'});}
}

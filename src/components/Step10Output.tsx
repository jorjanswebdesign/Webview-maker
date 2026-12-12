import React from 'react';
import type { AppConfig, OutputFormat } from '../types.ts';
import { AppConfigSchema } from '../utils/validation.ts';
import { Github, Hammer, ShieldCheck, AlertCircle, KeyRound, FlaskConical } from 'lucide-react';

interface Step10Props {
  config: AppConfig;
  onChange: (updates: Partial<AppConfig>) => void;
  onStartBuild: (mode: 'demo' | 'production') => void;
  isBuilding: boolean;
  validationError?: string | null;
}
export const Step10Output: React.FC<Step10Props> = ({ config, onChange, onStartBuild, isBuilding, validationError }) => {
  const formats: { id: OutputFormat; title: string; desc: string }[] = [
    { id: 'apk', title: 'APK', desc: 'Installable Android package.' },
    { id: 'aab', title: 'AAB', desc: 'Google Play publishing bundle.' },
    { id: 'both', title: 'APK + AAB', desc: 'Generate both Android package formats.' },
  ];
  const validation = AppConfigSchema.safeParse(config);
  const valid = validation.success;
  const validationIssues = validation.success ? [] : validation.error.issues;
  const hasCustomGithub = Boolean(config.githubToken?.trim() && config.githubRepo?.trim());
  return <div className="space-y-6">
    <div>
      <h2 className="text-xl font-semibold text-slate-100">10. Output Format & Build</h2>
      <p className="text-sm text-slate-400 mt-1">Choose a free temporary demo build or use a production signing key.</p>
    </div>
    <section className="space-y-3">
      <label className="block text-sm font-medium text-slate-200">Target output package</label>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {formats.map((format) => <button key={format.id} type="button" onClick={() => onChange({ outputFormat: format.id })}
          className={`p-3.5 rounded-xl border text-left transition-all ${config.outputFormat === format.id ? 'border-blue-500 bg-blue-500/10 text-slate-100' : 'border-slate-800 bg-slate-900/40 text-slate-400 hover:bg-slate-900'}`}>
          <div className="text-sm font-semibold text-slate-200">{format.title}</div><p className="text-xs text-slate-400 mt-1">{format.desc}</p>
        </button>)}
      </div>
    </section>
    <section className="space-y-3 p-5 rounded-xl bg-slate-900/60 border border-slate-800">
      <div className="flex items-center gap-2"><Github className="w-4 h-4 text-purple-400" /><span className="text-sm font-semibold text-slate-200">Use your own GitHub Actions worker <span className="text-slate-500">(optional)</span></span></div>
      <p className="text-xs text-slate-400">A fine-grained personal access token with Actions: read/write and Contents: read access, plus a repository containing this project's <code>build-apk.yml</code> workflow. Credentials are held in this page's memory and sent only to dispatch, status and download requests; they are not saved by this app.</p>
      <label className="block text-xs text-slate-300">GitHub Personal Access Token (optional)</label>
      <input type="password" autoComplete="off" value={config.githubToken || ''} onChange={e => onChange({ githubToken: e.target.value })} placeholder="github_pat_…" className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-sm text-slate-200 font-mono" />
      <label className="block text-xs text-slate-300">Repository (owner/repo)</label>
      <input type="text" autoComplete="off" value={config.githubRepo || ''} onChange={e => onChange({ githubRepo: e.target.value })} placeholder="your-account/Webview-maker" className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-sm text-slate-200 font-mono" />
      {(config.githubToken || config.githubRepo) && !hasCustomGithub && <p className="text-xs text-amber-300">Enter both a token and repository, or clear both fields to use the hosted worker.</p>}
    </section>
    <section className="space-y-3 p-5 rounded-xl bg-slate-900/60 border border-slate-800">
      <div className="flex items-center gap-2"><KeyRound className="w-4 h-4 text-blue-400" /><span className="text-sm font-semibold text-slate-200">Owner access key <span className="text-slate-500">(optional)</span></span></div>
      <p className="text-xs text-slate-400">Only needed for production builds using the hosted GitHub worker. Public demo builds do not need this key. You can instead use your own GitHub token above.</p>
      <input type="password" autoComplete="off" value={config.buildApiKey || ''} onChange={e => onChange({ buildApiKey: e.target.value })} placeholder="Hosted BUILD_API_KEY" className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-sm text-slate-200 font-mono" />
    </section>
    <section className="space-y-2 p-5 rounded-xl bg-slate-900/60 border border-slate-800">
      <div className="flex items-center gap-2"><ShieldCheck className="w-4 h-4 text-emerald-400" /><span className="text-sm font-semibold text-slate-200">Production signing</span></div>
      <p className="text-xs text-slate-400">For stable app updates, configure KEYSTORE_BASE64, KEYSTORE_PASS, KEY_ALIAS and KEY_PASS as GitHub Actions repository secrets. Without a configured release key, builds use a temporary key and cannot sign future updates.</p>
    </section>
    <section className="p-5 rounded-xl bg-slate-900/60 border border-slate-800 space-y-2">
      <div className="text-sm font-semibold text-slate-200">How builds work</div>
      <p className="text-xs text-slate-400">This site validates your configuration → GitHub Actions builds the Android project → a ZIP artifact becomes available to download. Artifacts expire after 7 days, so save your APK and source ZIP locally.</p>
      <p className="text-xs text-slate-500">Demo builds use a temporary key, are labeled DEMO / TESTING ONLY, and are limited to 3 per IP per hour.</p>
    </section>
    {validationError && <div className="p-4 rounded-lg bg-rose-950/20 border border-rose-800/40 text-rose-300 flex items-start gap-3 text-xs"><AlertCircle className="w-4 h-4 shrink-0 mt-0.5" /><span>{validationError} <a className="underline text-blue-300" href="https://github.com/jorjanswebdesign/Webview-maker#deploy-to-vercel" target="_blank" rel="noreferrer">Configuration help</a></span></div>}
    {!valid && <p className="text-xs text-amber-300">Complete required fields before building: {validationIssues.slice(0, 3).map(issue => issue.message).join(' · ')}</p>}
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
      <button type="button" onClick={() => onStartBuild('demo')} disabled={isBuilding || !valid || config.outputFormat !== 'apk' || Boolean(config.githubToken || config.githubRepo)}
        className="py-4 px-4 bg-gradient-to-r from-emerald-700 to-teal-700 hover:from-emerald-600 hover:to-teal-600 disabled:opacity-40 text-white font-semibold rounded-xl flex items-center justify-center gap-2 text-sm">
        <FlaskConical className="w-5 h-5" /> Build Demo APK (free, temporary key)
      </button>
      <button type="button" onClick={() => onStartBuild('production')} disabled={isBuilding || !valid || Boolean(config.githubToken?.trim()) !== Boolean(config.githubRepo?.trim())}
        className="py-4 px-4 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 disabled:opacity-40 text-white font-semibold rounded-xl flex items-center justify-center gap-2 text-sm">
        <Hammer className="w-5 h-5" /> Build Production APK / AAB
      </button>
    </div>
  </div>;
};

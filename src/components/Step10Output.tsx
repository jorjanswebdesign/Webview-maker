import React from 'react';
import type { AppConfig, OutputFormat } from '../types.ts';
import { Github, Hammer, ShieldCheck, AlertCircle, KeyRound } from 'lucide-react';

interface Step10Props {
  config: AppConfig;
  onChange: (updates: Partial<AppConfig>) => void;
  onStartBuild: () => void;
  isBuilding: boolean;
  validationError?: string | null;
}

export const Step10Output: React.FC<Step10Props> = ({
  config,
  onChange,
  onStartBuild,
  isBuilding,
  validationError,
}) => {
  const formats: { id: OutputFormat; title: string; desc: string }[] = [
    { id: 'apk', title: 'APK', desc: 'Installable Android package.' },
    { id: 'aab', title: 'AAB', desc: 'Google Play publishing bundle.' },
    { id: 'both', title: 'APK + AAB', desc: 'Generate both Android package formats.' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-slate-100">10. Output Format & Release Signing</h2>
        <p className="text-sm text-slate-400 mt-1">
          Select your Android package format. GitHub Actions performs the Android SDK build outside Vercel.
        </p>
      </div>

      <div className="space-y-3">
        <label className="block text-sm font-medium text-slate-200">Target Output Package</label>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {formats.map((format) => (
            <button
              key={format.id}
              type="button"
              onClick={() => onChange({ outputFormat: format.id })}
              className={`p-3.5 rounded-xl border text-left transition-all ${
                config.outputFormat === format.id
                  ? 'border-blue-500 bg-blue-500/10 text-slate-100'
                  : 'border-slate-800 bg-slate-900/40 text-slate-400 hover:bg-slate-900'
              }`}
            >
              <div className="text-sm font-semibold text-slate-200">{format.title}</div>
              <p className="text-xs text-slate-400 mt-1">{format.desc}</p>
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-3 p-5 rounded-xl bg-slate-900/60 border border-slate-800">
        <div className="flex items-center gap-2">
          <KeyRound className="w-4 h-4 text-blue-400" />
          <span className="text-sm font-semibold text-slate-200">Build Access Key</span>
        </div>
        <p className="text-xs text-slate-400">
          Enter the same private BUILD_API_KEY value configured in Vercel. This prevents anonymous visitors from using your GitHub Actions build minutes.
        </p>
        <input
          type="password"
          autoComplete="off"
          value={config.buildApiKey || ''}
          onChange={(event) => onChange({ buildApiKey: event.target.value })}
          placeholder="Paste your Vercel BUILD_API_KEY"
          className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-sm text-slate-200 font-mono"
        />
      </div>

      <div className="space-y-3 p-5 rounded-xl bg-slate-900/60 border border-slate-800">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-400" />
          <span className="text-sm font-semibold text-slate-200">Secure Release Signing</span>
        </div>
        <p className="text-xs text-slate-400 leading-relaxed">
          Signing keys are stored as GitHub Actions repository secrets and are never sent from this browser or stored in Vercel.
          Configure KEYSTORE_BASE64, KEYSTORE_PASS, KEY_ALIAS, and KEY_PASS in GitHub repository Settings → Secrets and variables → Actions.
        </p>
        <p className="text-xs text-amber-300">
          If no release keystore is configured, the worker creates a temporary signing key. That build can be installed for testing,
          but future updates require a consistent signing key.
        </p>
      </div>

      <div className="space-y-3 p-5 rounded-xl bg-slate-900/60 border border-slate-800">
        <div className="flex items-center gap-2">
          <Github className="w-4 h-4 text-purple-400" />
          <span className="text-sm font-semibold text-slate-200">GitHub Actions Android Worker</span>
        </div>
        <p className="text-xs text-slate-400 leading-relaxed">
          Vercel validates the app configuration and queues a remote Android build. GitHub Actions installs Java 17 and Android SDK 34,
          compiles the APK/AAB with Gradle, and stores downloadable build artifacts for seven days.
        </p>
        <div className="text-xs text-emerald-300">Build worker is selected automatically for Vercel deployments.</div>
      </div>

      {validationError && (
        <div className="p-4 rounded-lg bg-rose-950/20 border border-rose-800/40 text-rose-300 flex items-start gap-3 text-xs">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
          <span>{validationError}</span>
        </div>
      )}

      <div className="pt-2">
        <button
          type="button"
          onClick={() => {
            onChange({ buildWorkerMode: 'github_actions' });
            onStartBuild();
          }}
          disabled={isBuilding}
          className="w-full py-4 px-6 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 disabled:opacity-50 text-white font-semibold rounded-xl shadow-lg shadow-blue-500/20 transition-all flex items-center justify-center gap-3 text-base cursor-pointer"
        >
          <Hammer className={`w-5 h-5 ${isBuilding ? 'animate-spin' : ''}`} />
          <span>{isBuilding ? 'Compiling Android Package...' : 'Build Android Package'}</span>
        </button>
      </div>
    </div>
  );
};
